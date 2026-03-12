import type { Stage } from "@shared/schema";
import { subTasks } from "@shared/schema";
import type { IStorage } from "./storage";
import { db } from "./db";
import { eq } from "drizzle-orm";
import { sendSlaAlertEmail } from "./email-service";

function countWorkingDays(start: Date, end: Date): number {
  let count = 0;
  const current = new Date(start);
  current.setHours(0, 0, 0, 0);
  const endDate = new Date(end);
  endDate.setHours(0, 0, 0, 0);

  while (current <= endDate) {
    const dayOfWeek = current.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      count++;
    }
    current.setDate(current.getDate() + 1);
  }
  return count;
}

export interface SlaResult {
  stageId: number;
  stageName: string;
  slaWorkingDays: number;
  elapsedDays: number;
  percentConsumed: number;
  slaStatus: "On Track" | "At Risk" | "Breached";
}

export function calculateSlaStatus(stage: Stage): SlaResult {
  const startDate = stage.actualStartDate || stage.plannedStartDate;
  const endDate = stage.actualEndDate || new Date();
  const slaWorkingDays = stage.slaWorkingDays || 1;
  const isCompleted = !!stage.actualEndDate || stage.status === "Completed";

  let elapsedDays = 0;
  if (startDate) {
    elapsedDays = countWorkingDays(new Date(startDate), new Date(endDate));
  }

  const percentConsumed = Math.round((elapsedDays / slaWorkingDays) * 100);

  let slaStatus: "On Track" | "At Risk" | "Breached" = "On Track";
  if (isCompleted && percentConsumed <= 100) {
    slaStatus = "On Track";
  } else if (percentConsumed > 100) {
    slaStatus = "Breached";
  } else if (percentConsumed >= 100) {
    slaStatus = "Breached";
  } else if (percentConsumed >= 70) {
    slaStatus = "At Risk";
  }

  return {
    stageId: stage.id,
    stageName: stage.name,
    slaWorkingDays,
    elapsedDays,
    percentConsumed,
    slaStatus,
  };
}

export async function runSlaCheck(projectId: number, storage: IStorage): Promise<SlaResult[]> {
  const project = await storage.getProject(projectId);
  if (!project || !project.stages) return [];

  const results: SlaResult[] = [];

  const allUsers = await storage.getAllUsersWithRoles();

  for (const stage of project.stages) {
    if (stage.status === "Completed" || stage.status === "Cancelled") continue;
    if (!stage.actualStartDate && !stage.plannedStartDate) continue;

    const result = calculateSlaStatus(stage);
    results.push(result);

    const thresholds = [
      { pct: 100, type: "SLA Breach" as const, severity: "Critical" as const, escalationLevels: [3, 4], msg: `Stage "${stage.name}" has breached SLA (${result.percentConsumed}% consumed)` },
      { pct: 85, type: "SLA Warning" as const, severity: "High" as const, escalationLevels: [2], msg: `Stage "${stage.name}" at 85% SLA consumption (${result.percentConsumed}% consumed)` },
      { pct: 70, type: "At Risk" as const, severity: "Medium" as const, escalationLevels: [1], msg: `Stage "${stage.name}" at 70% SLA consumption (${result.percentConsumed}% consumed)` },
    ];

    for (const threshold of thresholds) {
      if (result.percentConsumed >= threshold.pct) {
        const existingAlerts = project.alerts?.filter(
          a => a.stageId === stage.id && a.type === threshold.type && !a.isResolved
        );
        if (!existingAlerts || existingAlerts.length === 0) {
          const createdAlert = await storage.createAlert({
            projectId,
            stageId: stage.id,
            type: threshold.type,
            severity: threshold.severity,
            message: threshold.msg,
            isResolved: false,
          });

          const notifiedUserIds = new Set<string>();

          const emailParams = {
            projectName: project.name,
            projectId,
            stageName: stage.name,
            alertType: threshold.type as "SLA Breach" | "SLA Warning" | "At Risk",
            severity: threshold.severity as "Critical" | "High" | "Medium",
            percentConsumed: result.percentConsumed,
            alertId: createdAlert.id,
          };

          const ownerName = (stage as any).owner?.name;
          if (ownerName) {
            const matchedUser = allUsers.find(u => {
              const fullName = [u.firstName, u.lastName].filter(Boolean).join(" ");
              return fullName.toLowerCase() === ownerName.toLowerCase();
            });
            if (matchedUser) {
              notifiedUserIds.add(matchedUser.id);
              await storage.createNotification({
                userId: matchedUser.id,
                type: threshold.type,
                title: `${threshold.severity} - ${threshold.type}`,
                message: `${threshold.msg} on project "${project.name}"`,
                link: `/projects/${projectId}`,
              });
              if (matchedUser.email) {
                sendSlaAlertEmail({ ...emailParams, recipientEmail: matchedUser.email, recipientName: [matchedUser.firstName, matchedUser.lastName].filter(Boolean).join(" ") || matchedUser.username || "Team Member" }).catch(() => {});
              }
            }
          }

          const pmoOwnerName = project.pmoOwner;
          if (pmoOwnerName) {
            const pmoUser = allUsers.find(u => {
              const fullName = [u.firstName, u.lastName].filter(Boolean).join(" ");
              return fullName.toLowerCase() === pmoOwnerName.toLowerCase();
            });
            if (pmoUser && !notifiedUserIds.has(pmoUser.id)) {
              notifiedUserIds.add(pmoUser.id);
              await storage.createNotification({
                userId: pmoUser.id,
                type: threshold.type,
                title: `${threshold.severity} - ${threshold.type}`,
                message: `${threshold.msg} on project "${project.name}"`,
                link: `/projects/${projectId}`,
              });
              if (pmoUser.email) {
                sendSlaAlertEmail({ ...emailParams, recipientEmail: pmoUser.email, recipientName: [pmoUser.firstName, pmoUser.lastName].filter(Boolean).join(" ") || pmoUser.username || "PMO Owner" }).catch(() => {});
              }
            }
          }

          const admins = allUsers.filter(u => u.role === "admin");
          for (const admin of admins) {
            if (!notifiedUserIds.has(admin.id)) {
              notifiedUserIds.add(admin.id);
              await storage.createNotification({
                userId: admin.id,
                type: threshold.type,
                title: `${threshold.severity} - ${threshold.type}`,
                message: `${threshold.msg} on project "${project.name}"`,
                link: `/projects/${projectId}`,
              });
              if (admin.email) {
                sendSlaAlertEmail({ ...emailParams, recipientEmail: admin.email, recipientName: [admin.firstName, admin.lastName].filter(Boolean).join(" ") || admin.username || "Admin" }).catch(() => {});
              }
            }
          }

          if (project.stakeholders && project.stakeholders.length > 0) {
            for (const ps of project.stakeholders) {
              const stakeholderLevel = ps.escalationLevel ?? 1;
              if (threshold.escalationLevels.includes(stakeholderLevel)) {
                const stakeholderName = ps.stakeholder?.name;
                if (!stakeholderName) continue;

                const matchedUser = allUsers.find(u => {
                  const fullName = [u.firstName, u.lastName].filter(Boolean).join(" ");
                  return fullName.toLowerCase() === stakeholderName.toLowerCase();
                });

                if (matchedUser && !notifiedUserIds.has(matchedUser.id)) {
                  notifiedUserIds.add(matchedUser.id);
                  await storage.createNotification({
                    userId: matchedUser.id,
                    type: threshold.type,
                    title: `Escalation Level ${stakeholderLevel} - ${threshold.type}`,
                    message: `${threshold.msg} on project "${project.name}" (Escalated to ${ps.responsibility})`,
                    link: `/projects/${projectId}`,
                  });
                  if (matchedUser.email) {
                    sendSlaAlertEmail({ ...emailParams, recipientEmail: matchedUser.email, recipientName: [matchedUser.firstName, matchedUser.lastName].filter(Boolean).join(" ") || matchedUser.username || stakeholderName, escalationLevel: stakeholderLevel }).catch(() => {});
                  }
                }
              }
            }
          }
        }
        break;
      }
    }
  }

  for (const stage of project.stages) {
    await updateSubtaskSlaStatuses(stage.id, storage);
  }

  return results;
}

export async function updateSubtaskSlaStatuses(stageId: number, storage: IStorage): Promise<void> {
  try {
    const allSubTasks = await storage.getStageSubTasks(stageId);
    if (allSubTasks.length === 0) return;

    for (const subtask of allSubTasks) {
      if (subtask.status === "Completed") {
        if (subtask.slaStatus !== "Completed") {
          await db.update(subTasks).set({ slaStatus: "Completed" }).where(eq(subTasks.id, subtask.id));
        }
        continue;
      }

      if (!subtask.slaWorkingDays || subtask.slaWorkingDays <= 0) continue;

      const startDate = subtask.actualStartDate || subtask.plannedStartDate;
      if (!startDate) continue;

      const elapsed = countWorkingDays(new Date(startDate), new Date());
      const percentConsumed = (elapsed / subtask.slaWorkingDays) * 100;

      let slaStatus: string;
      if (percentConsumed >= 100) {
        slaStatus = "Breached";
      } else if (percentConsumed >= 70) {
        slaStatus = "At Risk";
      } else {
        slaStatus = "On Track";
      }

      if (subtask.slaStatus !== slaStatus) {
        await db.update(subTasks).set({ slaStatus }).where(eq(subTasks.id, subtask.id));
      }
    }
  } catch (err) {
    console.error("Error updating subtask SLA statuses:", err);
  }
}
