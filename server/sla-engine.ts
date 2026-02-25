import type { Stage } from "@shared/schema";
import type { IStorage } from "./storage";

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

  let elapsedDays = 0;
  if (startDate) {
    elapsedDays = countWorkingDays(new Date(startDate), new Date(endDate));
  }

  const percentConsumed = Math.round((elapsedDays / slaWorkingDays) * 100);

  let slaStatus: "On Track" | "At Risk" | "Breached" = "On Track";
  if (percentConsumed >= 100) {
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
      { pct: 100, type: "SLA Breach" as const, severity: "Critical" as const, msg: `Stage "${stage.name}" has breached SLA (${result.percentConsumed}% consumed)` },
      { pct: 85, type: "SLA Warning" as const, severity: "High" as const, msg: `Stage "${stage.name}" at 85% SLA consumption (${result.percentConsumed}% consumed)` },
      { pct: 70, type: "At Risk" as const, severity: "Medium" as const, msg: `Stage "${stage.name}" at 70% SLA consumption (${result.percentConsumed}% consumed)` },
    ];

    for (const threshold of thresholds) {
      if (result.percentConsumed >= threshold.pct) {
        const existingAlerts = project.alerts?.filter(
          a => a.stageId === stage.id && a.type === threshold.type && !a.isResolved
        );
        if (!existingAlerts || existingAlerts.length === 0) {
          await storage.createAlert({
            projectId,
            stageId: stage.id,
            type: threshold.type,
            severity: threshold.severity,
            message: threshold.msg,
            isResolved: false,
          });

          const ownerName = (stage as any).owner?.name;
          if (ownerName) {
            const matchedUser = allUsers.find(u => {
              const fullName = [u.firstName, u.lastName].filter(Boolean).join(" ");
              return fullName.toLowerCase() === ownerName.toLowerCase();
            });
            if (matchedUser) {
              await storage.createNotification({
                userId: matchedUser.id,
                type: threshold.type,
                title: `${threshold.severity} - ${threshold.type}`,
                message: `${threshold.msg} on project "${project.name}"`,
                link: `/projects/${projectId}`,
              });
            }
          }

          const pmoOwnerName = project.pmoOwner;
          if (pmoOwnerName) {
            const pmoUser = allUsers.find(u => {
              const fullName = [u.firstName, u.lastName].filter(Boolean).join(" ");
              return fullName.toLowerCase() === pmoOwnerName.toLowerCase();
            });
            if (pmoUser) {
              const alreadyNotified = ownerName && allUsers.find(u => {
                const fn = [u.firstName, u.lastName].filter(Boolean).join(" ");
                return fn.toLowerCase() === ownerName.toLowerCase();
              })?.id === pmoUser.id;

              if (!alreadyNotified) {
                await storage.createNotification({
                  userId: pmoUser.id,
                  type: threshold.type,
                  title: `${threshold.severity} - ${threshold.type}`,
                  message: `${threshold.msg} on project "${project.name}"`,
                  link: `/projects/${projectId}`,
                });
              }
            }
          }

          const admins = allUsers.filter(u => u.role === "admin");
          for (const admin of admins) {
            const ownerUserId = ownerName ? allUsers.find(u => {
              const fn = [u.firstName, u.lastName].filter(Boolean).join(" ");
              return fn.toLowerCase() === ownerName.toLowerCase();
            })?.id : null;
            const pmoUserId = pmoOwnerName ? allUsers.find(u => {
              const fn = [u.firstName, u.lastName].filter(Boolean).join(" ");
              return fn.toLowerCase() === pmoOwnerName.toLowerCase();
            })?.id : null;

            if (admin.id !== ownerUserId && admin.id !== pmoUserId) {
              await storage.createNotification({
                userId: admin.id,
                type: threshold.type,
                title: `${threshold.severity} - ${threshold.type}`,
                message: `${threshold.msg} on project "${project.name}"`,
                link: `/projects/${projectId}`,
              });
            }
          }
        }
        break;
      }
    }
  }

  return results;
}
