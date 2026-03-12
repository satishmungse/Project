import type { Express, RequestHandler } from "express";
import type { Server } from "http";
import { storage, type IStorage } from "./storage";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { api } from "@shared/routes";
import { z } from "zod";
import type { AppRole } from "@shared/schema";
import { runSlaCheck, updateSubtaskSlaStatuses } from "./sla-engine";
import { sendStatusChangeEmail, sendTaskAssignmentEmail, createApprovalToken } from "./email-service";
import { generateRiskPrediction, generateDelayAnalysis, generateExecutiveSummary, generateSlaForecast, queryProjects, generateBudgetAnalysis, generateMonthlyReport, parseActionFromText, generateCostForecasts } from "./ai-service";
import { users } from "@shared/models/auth";
import { userRoles, projects, stakeholders, projectStakeholders, stages, subTasks, alerts, financialImpacts, comments, activityLogs, contractorPenalties, notifications, projectTemplates, projectRisks, projectCosts, projectAttachments, systemSettings, emailApprovalTokens, changeRequests, costForecasts, insertChangeRequestSchema, ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS, type PermissionKey } from "@shared/schema";
import { db } from "./db";
import { eq, desc, and } from "drizzle-orm";
import bcrypt from "bcryptjs";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";

const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`),
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
});

function getUserInfo(req: any): { userId: string; userName: string } {
  const userId = req.user?.id || "unknown";
  const userName = req.user?.username || "Unknown";
  return { userId, userName };
}

function buildActionResultPage(title: string, message: string, status: "success" | "error" | "info"): string {
  const color = status === "success" ? "#16A34A" : status === "error" ? "#DC2626" : "#2563EB";
  const icon = status === "success" ? "✓" : status === "error" ? "✗" : "ℹ";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} - Al Naboodah PMO</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:Arial,sans-serif;background:#f4f4f7;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px}
.card{background:#fff;border-radius:16px;box-shadow:0 4px 24px rgba(0,0,0,.08);max-width:480px;width:100%;text-align:center;overflow:hidden}
.header{background:#1a1a2e;padding:20px}.header h1{color:#fff;font-size:16px;font-weight:600}.header p{color:#a0a0b8;font-size:11px;margin-top:4px}
.icon{width:64px;height:64px;border-radius:50%;background:${color};color:#fff;display:flex;align-items:center;justify-content:center;font-size:28px;margin:24px auto 16px;font-weight:bold}
.body{padding:24px 32px 32px}.body h2{font-size:20px;color:#111;margin-bottom:8px}.body p{font-size:14px;color:#6b7280;line-height:1.6}
</style></head><body><div class="card">
<div class="header"><h1>Al Naboodah Projects</h1><p>Project Management Office</p></div>
<div class="body"><div class="icon">${icon}</div><h2>${title}</h2><p>${message}</p></div>
</div></body></html>`;
}

function buildConfirmationPage(title: string, description: string, buttonLabel: string, buttonColor: string, token: string): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} - Al Naboodah PMO</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:Arial,sans-serif;background:#f4f4f7;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px}
.card{background:#fff;border-radius:16px;box-shadow:0 4px 24px rgba(0,0,0,.08);max-width:480px;width:100%;text-align:center;overflow:hidden}
.header{background:#1a1a2e;padding:20px}.header h1{color:#fff;font-size:16px;font-weight:600}.header p{color:#a0a0b8;font-size:11px;margin-top:4px}
.body{padding:32px}.body h2{font-size:20px;color:#111;margin-bottom:12px}.body p{font-size:14px;color:#6b7280;line-height:1.6;margin-bottom:24px}
.btn{display:inline-block;background:${buttonColor};color:#fff;border:none;border-radius:8px;padding:14px 32px;font-size:15px;font-weight:600;cursor:pointer;text-decoration:none;transition:opacity .2s}
.btn:hover{opacity:.9}.btn:disabled{opacity:.5;cursor:not-allowed}.cancel{display:block;margin-top:12px;color:#9ca3af;font-size:13px;text-decoration:none}
</style></head><body><div class="card">
<div class="header"><h1>Al Naboodah Projects</h1><p>Project Management Office</p></div>
<div class="body">
<h2>${title}</h2><p>${description}</p>
<form method="POST" action="/api/email-action/${token}" id="actionForm">
<button type="submit" class="btn" id="confirmBtn">${buttonLabel}</button>
</form>
<a href="javascript:window.close()" class="cancel">Cancel</a>
</div></div>
<script>document.getElementById('actionForm').addEventListener('submit',function(){document.getElementById('confirmBtn').disabled=true;document.getElementById('confirmBtn').textContent='Processing...';})</script>
</body></html>`;
}

async function runSlaCheckAllProjects(): Promise<{ checkedProjects: number; alertsCreated: number }> {
  try {
    const allProjects = await storage.getProjects();
    const activeProjects = allProjects.filter(p => p.status === "In Progress" || p.status === "Pending");
    let alertsBefore = (await storage.getAlerts()).length;
    for (const project of activeProjects) {
      await runSlaCheck(project.id, storage);
    }
    let alertsAfter = (await storage.getAlerts()).length;
    const result = { checkedProjects: activeProjects.length, alertsCreated: alertsAfter - alertsBefore };
    if (result.alertsCreated > 0) {
      console.log(`[SLA Engine] Checked ${result.checkedProjects} projects, created ${result.alertsCreated} new alerts`);
    }
    return result;
  } catch (error) {
    console.error("[SLA Engine] Error running SLA check:", error);
    return { checkedProjects: 0, alertsCreated: 0 };
  }
}

function isRole(...allowedRoles: AppRole[]): RequestHandler {
  return async (req: any, res, next) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const role = await storage.getUserRole(userId);
      if (!allowedRoles.includes(role)) {
        return res.status(403).json({ message: "Forbidden: insufficient permissions" });
      }
      next();
    } catch {
      res.status(500).json({ message: "Internal server error" });
    }
  };
}

const isAdmin = isRole("admin");
const canEdit = isRole("admin", "pmo_manager", "project_manager");

async function notifyAssignee(assigneeName: string, taskName: string, stageId: number, projectId?: number, taskId?: number) {
  try {
    const allUsers = await db.select().from(users);
    const matchedUser = allUsers.find(u => {
      const fullName = [u.firstName, u.lastName].filter(Boolean).join(" ");
      return fullName.toLowerCase() === assigneeName.toLowerCase();
    });
    if (matchedUser) {
      let link = "/my-work";
      if (projectId) link = `/projects/${projectId}`;
      await storage.createNotification({
        userId: matchedUser.id,
        type: "Task Assignment",
        title: "New Task Assigned",
        message: `You have been assigned to sub-task: "${taskName}"`,
        link,
      });
      if (matchedUser.email && projectId) {
        const project = await storage.getProject(projectId);
        const stage = await storage.getStage(stageId);
        if (project) {
          sendTaskAssignmentEmail({
            recipientEmail: matchedUser.email,
            recipientName: [matchedUser.firstName, matchedUser.lastName].filter(Boolean).join(" ") || matchedUser.username || assigneeName,
            projectName: project.name,
            projectId,
            taskName,
            taskId,
            stageName: stage?.name || "Unknown Stage",
          }).catch(() => {});
        }
      }
    }
  } catch (err) {
    console.error("Error sending assignment notification:", err);
  }
}

async function notifyProjectTeam(projectId: number, storageRef: IStorage, message: string, type: string, link: string, emailContext?: { changeType: "status" | "rag"; oldValue: string; newValue: string }) {
  try {
    const project = await storageRef.getProject(projectId);
    if (!project) return;
    const allUsers = await storageRef.getAllUsersWithRoles();
    const notifiedIds = new Set<string>();

    const sendEmailToUser = (user: any) => {
      if (emailContext && user.email) {
        sendStatusChangeEmail({
          recipientEmail: user.email,
          recipientName: [user.firstName, user.lastName].filter(Boolean).join(" ") || user.username || "Team Member",
          projectName: project.name,
          projectId,
          ...emailContext,
        }).catch(() => {});
      }
    };

    const pmoOwnerName = project.pmoOwner;
    if (pmoOwnerName) {
      const pmoUser = allUsers.find(u => {
        const fullName = [u.firstName, u.lastName].filter(Boolean).join(" ");
        return fullName.toLowerCase() === pmoOwnerName.toLowerCase();
      });
      if (pmoUser) {
        await storageRef.createNotification({ userId: pmoUser.id, type, title: type, message, link });
        notifiedIds.add(pmoUser.id);
        sendEmailToUser(pmoUser);
      }
    }

    if (project.stakeholders) {
      for (const ps of project.stakeholders) {
        const stakeholderName = (ps as any).stakeholder?.name;
        if (!stakeholderName) continue;
        const matchedUser = allUsers.find(u => {
          const fullName = [u.firstName, u.lastName].filter(Boolean).join(" ");
          return fullName.toLowerCase() === stakeholderName.toLowerCase();
        });
        if (matchedUser && !notifiedIds.has(matchedUser.id)) {
          await storageRef.createNotification({ userId: matchedUser.id, type, title: type, message, link });
          notifiedIds.add(matchedUser.id);
          sendEmailToUser(matchedUser);
        }
      }
    }

    const admins = allUsers.filter(u => u.role === "admin");
    for (const admin of admins) {
      if (!notifiedIds.has(admin.id)) {
        await storageRef.createNotification({ userId: admin.id, type, title: type, message, link });
        notifiedIds.add(admin.id);
        sendEmailToUser(admin);
      }
    }
  } catch (err) {
    console.error("Error notifying project team:", err);
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  await setupAuth(app);
  registerAuthRoutes(app);

  app.get("/api/external/task/:token", async (req, res) => {
    try {
      const token = req.params.token;
      const [task] = await db.select().from(subTasks).where(eq(subTasks.externalToken, token));
      if (!task) return res.status(404).json({ message: "Task not found or link has expired" });
      const stage = await storage.getStage(task.stageId);
      const project = task.projectId ? await storage.getProject(task.projectId) : null;
      res.json({
        id: task.id,
        name: task.name,
        description: task.description,
        status: task.status,
        assignee: task.assignee,
        assigneeEmail: task.assigneeEmail,
        plannedStartDate: task.plannedStartDate,
        plannedEndDate: task.plannedEndDate,
        actualStartDate: task.actualStartDate,
        actualEndDate: task.actualEndDate,
        percentComplete: task.percentComplete,
        slaStatus: task.slaStatus,
        projectName: project?.name || "Unknown Project",
        stageName: stage?.name || "Unknown Stage",
        projectId: task.projectId,
      });
    } catch (err) {
      console.error("Error fetching external task:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put("/api/external/task/:token", async (req, res) => {
    try {
      const token = req.params.token;
      const [task] = await db.select().from(subTasks).where(eq(subTasks.externalToken, token));
      if (!task) return res.status(404).json({ message: "Task not found or link has expired" });

      const allowedFields: Record<string, any> = {};
      if (req.body.status) allowedFields.status = req.body.status;
      if (req.body.percentComplete !== undefined) allowedFields.percentComplete = Number(req.body.percentComplete);
      if (req.body.actualStartDate) allowedFields.actualStartDate = new Date(req.body.actualStartDate);
      if (req.body.actualEndDate) allowedFields.actualEndDate = new Date(req.body.actualEndDate);
      if (req.body.status === 'Completed' && !req.body.actualEndDate && task.status !== 'Completed') {
        allowedFields.actualEndDate = new Date();
      }
      if (req.body.status === 'In Progress' && !task.actualStartDate && !req.body.actualStartDate) {
        allowedFields.actualStartDate = new Date();
      }

      allowedFields.updatedAt = new Date();
      const [updated] = await db.update(subTasks).set(allowedFields).where(eq(subTasks.externalToken, token)).returning();

      await storage.createActivityLog({
        userId: "external",
        userName: task.assignee || task.assigneeEmail || "External User",
        action: "update",
        entityType: "subtask",
        entityId: task.id,
        details: `External user updated task "${task.name}" status to "${allowedFields.status || task.status}"`,
      });

      await syncStageDatesAndStatus(task.stageId);
      res.json(updated);
    } catch (err) {
      console.error("Error updating external task:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  const ACTION_LABELS: Record<string, { title: string; description: string; buttonLabel: string; buttonColor: string }> = {
    acknowledge_alert: { title: "Acknowledge Alert", description: "Click confirm to acknowledge this SLA alert. The team will be notified.", buttonLabel: "Confirm Acknowledgement", buttonColor: "#16A34A" },
    resolve_alert: { title: "Resolve Alert", description: "Click confirm to mark this alert as resolved.", buttonLabel: "Confirm Resolution", buttonColor: "#2563EB" },
    start_task: { title: "Start Task", description: "Click confirm to mark this task as In Progress. The start date will be recorded.", buttonLabel: "Confirm Start", buttonColor: "#2563EB" },
    complete_task: { title: "Complete Task", description: "Click confirm to mark this task as Completed.", buttonLabel: "Confirm Completion", buttonColor: "#16A34A" },
    approve_status: { title: "Approve Status Change", description: "Click confirm to approve this status change.", buttonLabel: "Confirm Approval", buttonColor: "#7C3AED" },
  };

  app.get("/api/email-action/:token", async (req, res) => {
    try {
      const token = req.params.token;
      const [record] = await db.select().from(emailApprovalTokens).where(eq(emailApprovalTokens.token, token));
      if (!record) return res.status(404).send(buildActionResultPage("Token Not Found", "This action link is invalid or has already been used.", "error"));
      if (record.used) return res.send(buildActionResultPage("Already Processed", "This action has already been completed.", "info"));
      if (new Date() > record.expiresAt) return res.send(buildActionResultPage("Link Expired", "This action link has expired. Please use the PMO system directly.", "error"));

      const labels = ACTION_LABELS[record.actionType] || { title: "Confirm Action", description: "Click confirm to proceed.", buttonLabel: "Confirm", buttonColor: "#7C3AED" };
      res.send(buildConfirmationPage(labels.title, labels.description, labels.buttonLabel, labels.buttonColor, token));
    } catch (err) {
      console.error("Error loading email action:", err);
      res.status(500).send(buildActionResultPage("Error", "An error occurred. Please try again or use the PMO system directly.", "error"));
    }
  });

  app.post("/api/email-action/:token", async (req, res) => {
    try {
      const token = req.params.token;
      const [record] = await db.select().from(emailApprovalTokens).where(eq(emailApprovalTokens.token, token));
      if (!record) return res.status(404).send(buildActionResultPage("Token Not Found", "This action link is invalid or has already been used.", "error"));
      if (record.used) return res.send(buildActionResultPage("Already Processed", "This action has already been completed.", "info"));
      if (new Date() > record.expiresAt) return res.send(buildActionResultPage("Link Expired", "This action link has expired. Please use the PMO system directly.", "error"));

      await db.update(emailApprovalTokens).set({ used: true }).where(eq(emailApprovalTokens.id, record.id));

      let resultTitle = "Action Completed";
      let resultMessage = "";
      let logDetails = "";

      switch (record.actionType) {
        case "acknowledge_alert": {
          const [alert] = await db.select().from(alerts).where(eq(alerts.id, record.entityId));
          if (!alert) { resultTitle = "Alert Not Found"; resultMessage = "The alert no longer exists."; break; }
          resultTitle = "Alert Acknowledged";
          resultMessage = `Alert "${alert.message}" has been acknowledged.`;
          logDetails = `Alert #${record.entityId} acknowledged via email: "${alert.message}"`;
          break;
        }
        case "resolve_alert": {
          const [alert] = await db.select().from(alerts).where(eq(alerts.id, record.entityId));
          if (!alert) { resultTitle = "Alert Not Found"; resultMessage = "The alert no longer exists."; break; }
          if (alert.isResolved) { resultTitle = "Already Resolved"; resultMessage = "This alert was already resolved."; break; }
          await db.update(alerts).set({ isResolved: true, resolvedAt: new Date() }).where(eq(alerts.id, record.entityId));
          resultTitle = "Alert Resolved";
          resultMessage = `Alert "${alert.message}" has been marked as resolved.`;
          logDetails = `Alert #${record.entityId} resolved via email: "${alert.message}"`;
          break;
        }
        case "start_task": {
          const [task] = await db.select().from(subTasks).where(eq(subTasks.id, record.entityId));
          if (!task) { resultTitle = "Task Not Found"; resultMessage = "The task no longer exists."; break; }
          if (task.status === "In Progress" || task.status === "Completed") { resultTitle = "Already Started"; resultMessage = `Task "${task.name}" is already ${task.status}.`; break; }
          await db.update(subTasks).set({ status: "In Progress", actualStartDate: new Date(), updatedAt: new Date() }).where(eq(subTasks.id, record.entityId));
          resultTitle = "Task Started";
          resultMessage = `Task "${task.name}" has been marked as In Progress.`;
          logDetails = `Sub-task "${task.name}" started via email action`;
          break;
        }
        case "complete_task": {
          const [task] = await db.select().from(subTasks).where(eq(subTasks.id, record.entityId));
          if (!task) { resultTitle = "Task Not Found"; resultMessage = "The task no longer exists."; break; }
          if (task.status === "Completed") { resultTitle = "Already Completed"; resultMessage = `Task "${task.name}" is already completed.`; break; }
          await db.update(subTasks).set({ status: "Completed", percentComplete: 100, actualEndDate: new Date(), updatedAt: new Date() }).where(eq(subTasks.id, record.entityId));
          resultTitle = "Task Completed";
          resultMessage = `Task "${task.name}" has been marked as Completed.`;
          logDetails = `Sub-task "${task.name}" completed via email action`;
          break;
        }
        case "approve_status": {
          const payload = record.payload ? JSON.parse(record.payload) : {};
          if (payload.newStatus) {
            const [project] = await db.select().from(projects).where(eq(projects.id, record.entityId));
            if (!project) { resultTitle = "Project Not Found"; resultMessage = "The project no longer exists."; break; }
            await db.update(projects).set({ status: payload.newStatus, updatedAt: new Date() }).where(eq(projects.id, record.entityId));
            resultTitle = "Status Approved";
            resultMessage = `Project "${project.name}" status updated to "${payload.newStatus}".`;
            logDetails = `Project "${project.name}" status changed to "${payload.newStatus}" via email approval`;
          }
          break;
        }
        default:
          resultMessage = "The action has been processed.";
      }

      if (logDetails) {
        await storage.createActivityLog({ userId: "email-action", userName: "Email Action", action: "email_approval", entityType: record.entityType, entityId: record.entityId, details: logDetails });
      }

      res.send(buildActionResultPage(resultTitle, resultMessage, "success"));
    } catch (err) {
      console.error("Error processing email action:", err);
      res.status(500).send(buildActionResultPage("Error", "An error occurred processing this action. Please try again or use the PMO system directly.", "error"));
    }
  });

  app.get("/api/settings", isAuthenticated, isRole("admin"), async (req, res) => {
    try {
      const settings = await storage.getAllSystemSettings();
      res.json(settings);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch settings" });
    }
  });

  app.put("/api/settings/:key", isAuthenticated, isRole("admin"), async (req: any, res) => {
    try {
      const { key } = req.params;
      const { value } = req.body;
      if (typeof value !== "string") return res.status(400).json({ message: "Value must be a string" });
      const { userId } = getUserInfo(req);
      await storage.setSystemSetting(key, value, userId);
      await storage.createActivityLog({ userId, userName: req.user?.username, action: "update", entityType: "setting", details: `Setting "${key}" changed to "${value}"` });
      res.json({ key, value });
    } catch (err) {
      res.status(500).json({ message: "Failed to update setting" });
    }
  });

  app.get(api.dashboard.stats.path, isAuthenticated, async (req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.projects.list.path, isAuthenticated, async (req, res) => {
    try {
      const projects = await storage.getProjects();
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.projects.get.path, isAuthenticated, async (req, res) => {
    try {
      const project = await storage.getProject(Number(req.params.id));
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      res.json(project);
    } catch (error) {
      console.error("Error fetching project:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.projects.create.path, isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const bodySchema = api.projects.create.input.extend({
        approvedBudget: z.coerce.number(),
        projectId: z.string().optional(),
        plannedStartDate: z.coerce.date(),
        plannedEndDate: z.coerce.date(),
        actualStartDate: z.coerce.date().nullable().optional(),
        actualEndDate: z.coerce.date().nullable().optional(),
        targetGoLiveDate: z.coerce.date().nullable().optional(),
      });
      const input = bodySchema.parse(req.body);
      if (!input.projectId) {
        const allProjects = await storage.getProjects();
        const year = new Date().getFullYear();
        const yearProjects = allProjects.filter(p => p.projectId.includes(`PRJ-${year}`));
        const maxNum = yearProjects.reduce((max, p) => {
          const match = p.projectId.match(/PRJ-\d+-(\d+)/);
          return match ? Math.max(max, parseInt(match[1], 10)) : max;
        }, 0);
        input.projectId = `PRJ-${year}-${String(maxNum + 1).padStart(3, '0')}`;
      }
      const { userId, userName } = getUserInfo(req);
      const templateId = req.body.templateId ? Number(req.body.templateId) : null;
      const project = await storage.createProject({ ...input, createdBy: userId } as any);

      if (templateId) {
        try {
          const allTemplates = await storage.getProjectTemplates();
          const template = allTemplates.find(t => t.id === templateId);
          if (template && template.stagesJson) {
            const templateStages = JSON.parse(template.stagesJson);
            if (Array.isArray(templateStages)) {
              for (const stg of templateStages) {
                await storage.createStage(project.id, {
                  name: stg.name || "Unnamed Stage",
                  sequence: stg.sequence || 1,
                  slaWorkingDays: stg.slaWorkingDays || 10,
                  ownerId: null,
                  status: "Pending",
                } as any);
              }
            }
          }
        } catch (tplErr) {
          console.error("Error applying template stages:", tplErr);
        }
      }

      await storage.createActivityLog({ userId, userName, action: "create", entityType: "project", entityId: project.id, details: `Created project "${project.name}"${templateId ? " (from template)" : ""}` });
      res.status(201).json(project);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      console.error("Error creating project:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put(api.projects.update.path, isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const bodySchema = api.projects.update.input.extend({
        approvedBudget: z.coerce.number().optional(),
        plannedStartDate: z.coerce.date().optional(),
        plannedEndDate: z.coerce.date().optional(),
        actualStartDate: z.coerce.date().nullable().optional(),
        actualEndDate: z.coerce.date().nullable().optional(),
        targetGoLiveDate: z.coerce.date().nullable().optional(),
      });
      const input = bodySchema.parse(req.body);
      const projectId = Number(req.params.id);
      if (input.status === "In Progress" || input.status === "Active") {
        const existing = await storage.getProject(projectId);
        if (existing && existing.status !== "In Progress" && existing.status !== "Active") {
          const hasStakeholders = existing.stakeholders && existing.stakeholders.length > 0;
          if (!hasStakeholders) {
            return res.status(400).json({ message: "Cannot activate project: at least one stakeholder must be assigned before moving to In Progress." });
          }
        }
      }
      const existingProject = await storage.getProject(projectId);
      const project = await storage.updateProject(projectId, input);
      const { userId, userName } = getUserInfo(req);

      if (existingProject) {
        const trackFields: { key: string; label: string }[] = [
          { key: "name", label: "Name" },
          { key: "status", label: "Status" },
          { key: "ragStatus", label: "RAG Status" },
          { key: "priority", label: "Priority" },
          { key: "approvedBudget", label: "Approved Budget" },
          { key: "percentComplete", label: "Percent Complete" },
          { key: "sponsor", label: "Sponsor" },
          { key: "pmoOwner", label: "PMO Owner" },
          { key: "businessUnit", label: "Business Unit" },
          { key: "projectType", label: "Project Type" },
          { key: "description", label: "Description" },
          { key: "location", label: "Location" },
        ];
        for (const field of trackFields) {
          const oldVal = (existingProject as any)[field.key];
          const newVal = (input as any)[field.key];
          if (newVal !== undefined && String(newVal ?? "") !== String(oldVal ?? "")) {
            await storage.createActivityLog({
              userId,
              userName,
              action: "field_change",
              entityType: "project",
              entityId: project.id,
              details: `${field.label} changed from '${oldVal ?? ""}' to '${newVal ?? ""}'`,
            });
          }
        }
      }

      await storage.createActivityLog({ userId, userName, action: "update", entityType: "project", entityId: project.id, details: `Updated project "${project.name}"` });

      if (input.status && existingProject && input.status !== existingProject.status) {
        await notifyProjectTeam(projectId, storage, `Project "${project.name}" status changed to ${input.status}`, "Status Change", `/projects/${projectId}`, { changeType: "status", oldValue: existingProject.status, newValue: input.status });
      }
      if (input.ragStatus && existingProject && input.ragStatus !== existingProject.ragStatus) {
        if (input.ragStatus === "Red" || input.ragStatus === "Amber") {
          await notifyProjectTeam(projectId, storage, `Project "${project.name}" RAG status changed to ${input.ragStatus}`, "RAG Alert", `/projects/${projectId}`, { changeType: "rag", oldValue: existingProject.ragStatus, newValue: input.ragStatus });
        }
      }

      res.json(project);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      console.error("Error updating project:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete(api.projects.delete.path, isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const project = await storage.getProject(id);
      await storage.deleteProject(id);
      const { userId, userName } = getUserInfo(req);
      await storage.createActivityLog({ userId, userName, action: "delete", entityType: "project", entityId: id, details: `Deleted project "${project?.name || id}"` });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting project:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.stakeholders.list.path, isAuthenticated, async (req, res) => {
    try {
      const stakeholders = await storage.getStakeholders();
      res.json(stakeholders);
    } catch (error) {
      console.error("Error fetching stakeholders:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.stakeholders.create.path, isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const input = api.stakeholders.create.input.parse(req.body);
      const stakeholder = await storage.createStakeholder(input);
      const { userId, userName } = getUserInfo(req);
      await storage.createActivityLog({ userId, userName, action: "create", entityType: "stakeholder", entityId: stakeholder.id, details: `Created stakeholder "${stakeholder.name}"` });
      res.status(201).json(stakeholder);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      console.error("Error creating stakeholder:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put(api.stakeholders.update.path, isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const input = api.stakeholders.update.input.parse(req.body);
      const stakeholder = await storage.updateStakeholder(Number(req.params.id), input);
      const { userId, userName } = getUserInfo(req);
      await storage.createActivityLog({ userId, userName, action: "update", entityType: "stakeholder", entityId: stakeholder.id, details: `Updated stakeholder "${stakeholder.name}"` });
      res.json(stakeholder);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      console.error("Error updating stakeholder:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete(api.stakeholders.delete.path, isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      await storage.deleteStakeholder(Number(req.params.id));
      const { userId, userName } = getUserInfo(req);
      await storage.createActivityLog({ userId, userName, action: "delete", entityType: "stakeholder", entityId: Number(req.params.id), details: `Deleted stakeholder #${req.params.id}` });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting stakeholder:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.projectStakeholders.list.path, isAuthenticated, async (req, res) => {
    try {
      const projectStakeholders = await storage.getProjectStakeholders(Number(req.params.projectId));
      res.json(projectStakeholders);
    } catch (error) {
      console.error("Error fetching project stakeholders:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.projectStakeholders.add.path, isAuthenticated, canEdit, async (req, res) => {
    try {
      const bodySchema = api.projectStakeholders.add.input.extend({
        stakeholderId: z.coerce.number(),
        slaWorkingDays: z.coerce.number().optional(),
        escalationLevel: z.coerce.number().optional(),
      });
      const input = bodySchema.parse(req.body);
      const ps = await storage.addProjectStakeholder(Number(req.params.projectId), input);
      res.status(201).json(ps);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      console.error("Error adding project stakeholder:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete(api.projectStakeholders.remove.path, isAuthenticated, canEdit, async (req, res) => {
    try {
      await storage.removeProjectStakeholder(Number(req.params.projectId), Number(req.params.stakeholderId));
      res.status(204).send();
    } catch (error) {
      console.error("Error removing project stakeholder:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.stages.list.path, isAuthenticated, async (req, res) => {
    try {
      const stages = await storage.getProjectStages(Number(req.params.projectId));
      res.json(stages);
    } catch (error) {
      console.error("Error fetching stages:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.stages.create.path, isAuthenticated, canEdit, async (req, res) => {
    try {
      const bodySchema = api.stages.create.input.extend({
        sequence: z.coerce.number(),
        ownerId: z.coerce.number().optional(),
        slaWorkingDays: z.coerce.number(),
        delayDays: z.coerce.number().optional(),
        plannedStartDate: z.coerce.date().nullable().optional(),
        plannedEndDate: z.coerce.date().nullable().optional(),
        actualStartDate: z.coerce.date().nullable().optional(),
        actualEndDate: z.coerce.date().nullable().optional(),
      });
      const input = bodySchema.parse(req.body);
      const stage = await storage.createStage(Number(req.params.projectId), input);
      res.status(201).json(stage);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      console.error("Error creating stage:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put(api.stages.update.path, isAuthenticated, canEdit, async (req, res) => {
    try {
      const bodySchema = api.stages.update.input.extend({
        sequence: z.coerce.number().optional(),
        ownerId: z.coerce.number().optional(),
        slaWorkingDays: z.coerce.number().optional(),
        delayDays: z.coerce.number().optional(),
        plannedStartDate: z.coerce.date().nullable().optional(),
        plannedEndDate: z.coerce.date().nullable().optional(),
        actualStartDate: z.coerce.date().nullable().optional(),
        actualEndDate: z.coerce.date().nullable().optional(),
      });
      const input = bodySchema.parse(req.body);
      if (input.status === 'Completed' && !('percentComplete' in req.body)) {
        (input as any).percentComplete = 100;
      }
      const stage = await storage.updateStage(Number(req.params.id), input);

      if (stage.projectId) {
        const projectStages = await storage.getProjectStages(stage.projectId);
        if (projectStages.length > 0) {
          const avgPercent = Math.round(
            projectStages.reduce((sum, s) => sum + (s.percentComplete || 0), 0) / projectStages.length
          );
          await db.update(projects).set({ percentComplete: avgPercent, updatedAt: new Date() }).where(eq(projects.id, stage.projectId));
        }
      }

      res.json(stage);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      console.error("Error updating stage:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete(api.stages.delete.path, isAuthenticated, canEdit, async (req, res) => {
    try {
      await storage.deleteStage(Number(req.params.id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting stage:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.alerts.list.path, isAuthenticated, async (req: any, res) => {
    try {
      const allAlerts = await storage.getAlerts();
      res.json(allAlerts);
    } catch (error) {
      console.error("Error fetching alerts:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch(api.alerts.resolve.path, isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const resolved = await storage.resolveAlert(id);
      const { userId, userName } = getUserInfo(req);
      await storage.createActivityLog({ userId, userName, action: "resolve_alert", entityType: "alert", entityId: id, details: `Resolved alert: "${resolved.message}"` });
      res.json(resolved);
    } catch (error) {
      console.error("Error resolving alert:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.financialImpacts.list.path, isAuthenticated, async (req, res) => {
    try {
      const impacts = await storage.getProjectFinancialImpacts(Number(req.params.projectId));
      res.json(impacts);
    } catch (error) {
      console.error("Error fetching financial impacts:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.financialImpacts.create.path, isAuthenticated, canEdit, async (req, res) => {
    try {
      const bodySchema = api.financialImpacts.create.input.extend({
        stageId: z.coerce.number().optional(),
        costPerDay: z.coerce.number().optional(),
        totalCost: z.coerce.number(),
        delayDays: z.coerce.number().optional(),
      });
      const input = bodySchema.parse(req.body);
      const impact = await storage.createFinancialImpact(Number(req.params.projectId), input);
      res.status(201).json(impact);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      console.error("Error creating financial impact:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.admin.users.path, isAuthenticated, isAdmin, async (req, res) => {
    try {
      const users = await storage.getAllUsersWithRoles();
      res.json(users);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.admin.createUser.path, isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const input = api.admin.createUser.input.parse(req.body);
      const { userId, userName } = getUserInfo(req);
      const newUser = await storage.createManualUser(input, userId);
      await storage.createActivityLog({ userId, userName, action: "create_user", entityType: "user", entityId: null, details: `Created user "${input.firstName} ${input.lastName}" with role "${input.role}"` });
      res.status(201).json(newUser);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      if (err instanceof Error && err.message.includes("already exists")) {
        return res.status(400).json({ message: err.message });
      }
      console.error("Error creating user:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put(api.admin.assignRole.path, isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const input = api.admin.assignRole.input.parse(req.body);
      const targetUserId = req.params.id;
      const { userId, userName } = getUserInfo(req);
      await storage.setUserRole(targetUserId, input.role as AppRole, userId);
      await storage.createActivityLog({ userId, userName, action: "assign_role", entityType: "user", entityId: null, details: `Assigned role "${input.role}" to user ${targetUserId}` });
      res.json({ message: "Role updated successfully" });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      console.error("Error assigning role:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put("/api/admin/users/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const targetUserId = req.params.id;
      const { firstName, lastName, email } = req.body;
      const updates: any = {};
      if (firstName !== undefined) updates.firstName = firstName;
      if (lastName !== undefined) updates.lastName = lastName;
      if (email !== undefined) updates.email = email;
      const [updated] = await db.update(users).set({ ...updates, updatedAt: new Date() }).where(eq(users.id, targetUserId)).returning();
      if (!updated) return res.status(404).json({ message: "User not found" });
      const { userId, userName } = getUserInfo(req);
      await storage.createActivityLog({ userId, userName, action: "update_user", entityType: "user", entityId: null, details: `Updated user "${updated.firstName} ${updated.lastName}"` });
      res.json({ message: "User updated successfully", user: updated });
    } catch (err) {
      console.error("Error updating user:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/admin/users/:id/reset-password", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const targetUserId = req.params.id;
      const { newPassword } = req.body;
      if (!newPassword || newPassword.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      const [updated] = await db.update(users).set({ password: hashedPassword, updatedAt: new Date() }).where(eq(users.id, targetUserId)).returning();
      if (!updated) return res.status(404).json({ message: "User not found" });
      const { userId, userName } = getUserInfo(req);
      await storage.createActivityLog({ userId, userName, action: "reset_password", entityType: "user", entityId: null, details: `Reset password for user "${updated.firstName} ${updated.lastName}"` });
      res.json({ message: "Password reset successfully" });
    } catch (err) {
      console.error("Error resetting password:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });


  app.get("/api/admin/roles", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const roles = await storage.getAllRoles();
      res.json(roles);
    } catch (err) {
      console.error("Error fetching roles:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/admin/roles", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { name, displayName, description } = req.body;
      if (!name || !displayName) return res.status(400).json({ message: "Name and display name are required" });
      const slug = name.toLowerCase().replace(/[^a-z0-9_]/g, '_');
      const role = await storage.createRole({ name: slug, displayName, description });
      const { userId, userName } = getUserInfo(req);
      await storage.createActivityLog({ userId, userName, action: "create", entityType: "role", entityId: role.id, details: `Created role "${displayName}"` });
      res.status(201).json(role);
    } catch (err: any) {
      if (err.code === '23505') return res.status(409).json({ message: "A role with this name already exists" });
      console.error("Error creating role:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put("/api/admin/roles/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { displayName, description } = req.body;
      const role = await storage.updateRole(Number(req.params.id), { displayName, description });
      const { userId, userName } = getUserInfo(req);
      await storage.createActivityLog({ userId, userName, action: "update", entityType: "role", entityId: role.id, details: `Updated role "${role.displayName}"` });
      res.json(role);
    } catch (err) {
      console.error("Error updating role:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/admin/roles/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      await storage.deleteRole(Number(req.params.id));
      const { userId, userName } = getUserInfo(req);
      await storage.createActivityLog({ userId, userName, action: "delete", entityType: "role", entityId: Number(req.params.id), details: `Deleted role` });
      res.status(204).send();
    } catch (err: any) {
      if (err.message === "Cannot delete system role" || err.message === "Cannot delete role with assigned users") return res.status(400).json({ message: err.message });
      console.error("Error deleting role:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/admin/permissions", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const saved = await storage.getAllRolePermissions();
      const roles = await storage.getAllRoles();
      const result: Record<string, Record<string, boolean>> = {};
      for (const role of roles) {
        result[role.name] = {};
        const defaults = DEFAULT_ROLE_PERMISSIONS[role.name] || [];
        for (const perm of ALL_PERMISSIONS) {
          const savedPerm = saved.find(s => s.role === role.name && s.permission === perm);
          result[role.name][perm] = savedPerm ? savedPerm.allowed : defaults.includes(perm);
        }
      }
      res.json({ permissions: ALL_PERMISSIONS, roles: roles, matrix: result });
    } catch (err) {
      console.error("Error fetching permissions:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put("/api/admin/permissions/:role", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const role = req.params.role;
      if (role === "admin") return res.status(400).json({ message: "Cannot modify admin permissions" });
      const { permissions } = req.body;
      if (!Array.isArray(permissions)) return res.status(400).json({ message: "Permissions must be an array" });
      await storage.setRolePermissions(role, permissions);
      const { userId, userName } = getUserInfo(req);
      await storage.createActivityLog({ userId, userName, action: "update", entityType: "role_permissions", details: `Updated permissions for role "${role}"` });
      res.json({ message: "Permissions updated" });
    } catch (err) {
      console.error("Error updating permissions:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/projects/import", isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const projectsData = req.body.projects;
      if (!Array.isArray(projectsData) || projectsData.length === 0) {
        return res.status(400).json({ message: "No projects provided" });
      }
      const { userId, userName } = getUserInfo(req);
      const results: { imported: number; errors: string[] } = { imported: 0, errors: [] };
      for (let i = 0; i < projectsData.length; i++) {
        try {
          const pd = projectsData[i];
          const project = await storage.createProject({
            name: pd.name || `Imported Project ${i + 1}`,
            businessUnit: pd.businessUnit || "",
            projectType: pd.projectType || "",
            priority: pd.priority || "Medium",
            sponsor: pd.sponsor || "",
            pmoOwner: pd.pmoOwner || "",
            location: pd.location || null,
            description: pd.description || "",
            plannedStartDate: pd.plannedStartDate ? new Date(pd.plannedStartDate).toISOString() : null,
            plannedEndDate: pd.plannedEndDate ? new Date(pd.plannedEndDate).toISOString() : null,
            approvedBudget: pd.approvedBudget ? String(pd.approvedBudget) : "0",
            status: pd.status || "Pending",
            ragStatus: pd.ragStatus || "Green",
          } as any);
          if (pd.stages && Array.isArray(pd.stages)) {
            for (const stg of pd.stages) {
              const createdStage = await storage.createStage(project.id, {
                name: stg.name,
                sequence: stg.sequence || 1,
                ownerId: stg.ownerId || null,
                slaWorkingDays: stg.slaWorkingDays || 10,
                plannedStartDate: stg.plannedStartDate || null,
                plannedEndDate: stg.plannedEndDate || null,
                status: stg.status || "Pending",
              } as any);
              if (stg.subTasks && Array.isArray(stg.subTasks)) {
                for (const st of stg.subTasks) {
                  await storage.createSubTask({
                    stageId: createdStage.id,
                    projectId: project.id,
                    name: st.name,
                    description: st.description || null,
                    assignee: st.assignee || "",
                    status: st.status || "Pending",
                    plannedStartDate: st.plannedStartDate ? new Date(st.plannedStartDate).toISOString() : null,
                    plannedEndDate: st.plannedEndDate ? new Date(st.plannedEndDate).toISOString() : null,
                    estimatedCost: st.estimatedCost || null,
                    actualCost: null,
                    slaWorkingDays: st.slaWorkingDays || null,
                    percentComplete: 0,
                  } as any);
                }
              }
            }
          }
          results.imported++;
          await storage.createActivityLog({ userId, userName, action: "import", entityType: "project", entityId: project.id, details: `Imported project "${project.name}"` });
        } catch (err: any) {
          results.errors.push(`Row ${i + 1}: ${err.message || "Unknown error"}`);
        }
      }
      res.json(results);
    } catch (err) {
      console.error("Error importing projects:", err);
      res.status(500).json({ message: "Failed to import projects" });
    }
  });

  app.get("/api/projects/:projectId/costs", isAuthenticated, async (req: any, res) => {
    try {
      const projectId = Number(req.params.projectId);
      const costs = await db.select().from(projectCosts).where(eq(projectCosts.projectId, projectId)).orderBy(projectCosts.createdAt);
      res.json(costs);
    } catch (err) {
      console.error("Error fetching costs:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/projects/:projectId/costs", isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const projectId = Number(req.params.projectId);
      const { category, description, amount, vendor, invoiceRef, costDate } = req.body;
      if (!category || !description || amount === undefined) {
        return res.status(400).json({ message: "Category, description, and amount are required" });
      }
      const { userId, userName } = getUserInfo(req);
      const [cost] = await db.insert(projectCosts).values({
        projectId,
        category,
        description,
        amount: String(amount),
        vendor: vendor || null,
        invoiceRef: invoiceRef || null,
        costDate: costDate ? new Date(costDate) : new Date(),
        addedBy: userId,
        addedByName: userName,
      }).returning();
      const allCosts = await db.select().from(projectCosts).where(eq(projectCosts.projectId, projectId));
      const totalCost = allCosts.reduce((sum, c) => sum + Number(c.amount), 0);
      await db.update(projects).set({ actualCost: String(totalCost), updatedAt: new Date() }).where(eq(projects.id, projectId));
      await storage.createActivityLog({ userId, userName, action: "add_cost", entityType: "project", entityId: projectId, details: `Added cost "${description}" - AED ${Number(amount).toLocaleString()}` });
      res.status(201).json(cost);
    } catch (err) {
      console.error("Error adding cost:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/costs/:id", isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const [cost] = await db.select().from(projectCosts).where(eq(projectCosts.id, Number(req.params.id)));
      if (!cost) return res.status(404).json({ message: "Cost entry not found" });
      await db.delete(projectCosts).where(eq(projectCosts.id, cost.id));
      const remainingCosts = await db.select().from(projectCosts).where(eq(projectCosts.projectId, cost.projectId));
      const totalCost = remainingCosts.reduce((sum, c) => sum + Number(c.amount), 0);
      await db.update(projects).set({ actualCost: String(totalCost), updatedAt: new Date() }).where(eq(projects.id, cost.projectId));
      const { userId, userName } = getUserInfo(req);
      await storage.createActivityLog({ userId, userName, action: "delete_cost", entityType: "project", entityId: cost.projectId, details: `Deleted cost "${cost.description}" - AED ${Number(cost.amount).toLocaleString()}` });
      res.json({ message: "Cost entry deleted" });
    } catch (err) {
      console.error("Error deleting cost:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/projects/:projectId/attachments", isAuthenticated, async (req: any, res) => {
    try {
      const projectId = Number(req.params.projectId);
      const attachments = await db.select().from(projectAttachments).where(eq(projectAttachments.projectId, projectId)).orderBy(projectAttachments.createdAt);
      res.json(attachments);
    } catch (err) {
      console.error("Error fetching attachments:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/projects/:projectId/attachments", isAuthenticated, canEdit, upload.single("file"), async (req: any, res) => {
    try {
      const projectId = Number(req.params.projectId);
      const file = req.file;
      if (!file) return res.status(400).json({ message: "No file uploaded" });
      const { userId, userName } = getUserInfo(req);
      const [attachment] = await db.insert(projectAttachments).values({
        projectId,
        fileName: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        uploadedBy: userId,
        uploadedByName: userName,
      }).returning();
      await storage.createActivityLog({ userId, userName, action: "upload_file", entityType: "project", entityId: projectId, details: `Uploaded "${file.originalname}"` });
      res.status(201).json(attachment);
    } catch (err) {
      console.error("Error uploading attachment:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/attachments/:id/download", isAuthenticated, async (req: any, res) => {
    try {
      const [attachment] = await db.select().from(projectAttachments).where(eq(projectAttachments.id, Number(req.params.id)));
      if (!attachment) return res.status(404).json({ message: "Attachment not found" });
      const filePath = path.join(uploadDir, attachment.fileName);
      if (!fs.existsSync(filePath)) return res.status(404).json({ message: "File not found on server" });
      res.setHeader("Content-Disposition", `attachment; filename="${attachment.originalName}"`);
      if (attachment.mimeType) res.setHeader("Content-Type", attachment.mimeType);
      res.sendFile(filePath);
    } catch (err) {
      console.error("Error downloading attachment:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/attachments/:id", isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const [attachment] = await db.select().from(projectAttachments).where(eq(projectAttachments.id, Number(req.params.id)));
      if (!attachment) return res.status(404).json({ message: "Attachment not found" });
      const filePath = path.join(uploadDir, attachment.fileName);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      await db.delete(projectAttachments).where(eq(projectAttachments.id, attachment.id));
      const { userId, userName } = getUserInfo(req);
      await storage.createActivityLog({ userId, userName, action: "delete_file", entityType: "project", entityId: attachment.projectId, details: `Deleted "${attachment.originalName}"` });
      res.json({ message: "Attachment deleted" });
    } catch (err) {
      console.error("Error deleting attachment:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/stages/:stageId/attachments", isAuthenticated, async (req: any, res) => {
    try {
      const stageId = Number(req.params.stageId);
      const attachments = await db.select().from(projectAttachments).where(eq(projectAttachments.stageId, stageId)).orderBy(projectAttachments.createdAt);
      res.json(attachments);
    } catch (err) {
      console.error("Error fetching stage attachments:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/stages/:stageId/attachments", isAuthenticated, canEdit, upload.single("file"), async (req: any, res) => {
    try {
      const stageId = Number(req.params.stageId);
      const file = req.file;
      if (!file) return res.status(400).json({ message: "No file uploaded" });
      const [stage] = await db.select().from(stages).where(eq(stages.id, stageId));
      if (!stage) return res.status(404).json({ message: "Stage not found" });
      const { userId, userName } = getUserInfo(req);
      const [attachment] = await db.insert(projectAttachments).values({
        projectId: stage.projectId,
        stageId,
        fileName: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        uploadedBy: userId,
        uploadedByName: userName,
      }).returning();
      await storage.createActivityLog({ userId, userName, action: "upload_file", entityType: "stage", entityId: stageId, details: `Uploaded "${file.originalname}" to stage` });
      res.status(201).json(attachment);
    } catch (err) {
      console.error("Error uploading stage attachment:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/subtasks/:subTaskId/attachments", isAuthenticated, async (req: any, res) => {
    try {
      const subTaskId = Number(req.params.subTaskId);
      const attachments = await db.select().from(projectAttachments).where(eq(projectAttachments.subTaskId, subTaskId)).orderBy(projectAttachments.createdAt);
      res.json(attachments);
    } catch (err) {
      console.error("Error fetching subtask attachments:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/subtasks/:subTaskId/attachments", isAuthenticated, canEdit, upload.single("file"), async (req: any, res) => {
    try {
      const subTaskId = Number(req.params.subTaskId);
      const file = req.file;
      if (!file) return res.status(400).json({ message: "No file uploaded" });
      const [task] = await db.select().from(subTasks).where(eq(subTasks.id, subTaskId));
      if (!task) return res.status(404).json({ message: "Sub-task not found" });
      const { userId, userName } = getUserInfo(req);
      const [attachment] = await db.insert(projectAttachments).values({
        projectId: task.projectId,
        stageId: task.stageId,
        subTaskId,
        fileName: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        uploadedBy: userId,
        uploadedByName: userName,
      }).returning();
      await storage.createActivityLog({ userId, userName, action: "upload_file", entityType: "subtask", entityId: subTaskId, details: `Uploaded "${file.originalname}" to sub-task` });
      res.status(201).json(attachment);
    } catch (err) {
      console.error("Error uploading subtask attachment:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.activityLogs.list.path, isAuthenticated, async (req, res) => {
    try {
      const filters: any = {};
      if (req.query.userId) filters.userId = String(req.query.userId);
      if (req.query.action) filters.action = String(req.query.action);
      if (req.query.entityType) filters.entityType = String(req.query.entityType);
      if (req.query.limit) filters.limit = Number(req.query.limit);
      if (req.query.offset) filters.offset = Number(req.query.offset);
      const logs = await storage.getActivityLogs(filters);
      res.json(logs);
    } catch (error) {
      console.error("Error fetching activity logs:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.comments.list.path, isAuthenticated, async (req, res) => {
    try {
      const comments = await storage.getProjectComments(Number(req.params.projectId));
      res.json(comments);
    } catch (error) {
      console.error("Error fetching comments:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.comments.create.path, isAuthenticated, async (req: any, res) => {
    try {
      const input = api.comments.create.input.parse(req.body);
      const { userId, userName } = getUserInfo(req);
      const comment = await storage.createComment({
        ...input,
        projectId: Number(req.params.projectId),
        userId,
        userName,
      });
      res.status(201).json(comment);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message, field: err.errors[0].path.join('.') });
      }
      console.error("Error creating comment:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete(api.comments.delete.path, isAuthenticated, async (req: any, res) => {
    try {
      const { userId } = getUserInfo(req);
      const role = await storage.getUserRole(userId);
      if (role !== "admin") {
        return res.status(403).json({ message: "Only admins can delete comments" });
      }
      await storage.deleteComment(Number(req.params.id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting comment:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/stages/:stageId/subtasks", isAuthenticated, async (req, res) => {
    try {
      const subTasks = await storage.getStageSubTasks(Number(req.params.stageId));
      res.json(subTasks);
    } catch (error) {
      console.error("Error fetching sub-tasks:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  async function syncStageDatesAndStatus(stageId: number) {
    try {
      const allSubTasks = await storage.getStageSubTasks(stageId);
      if (allSubTasks.length === 0) return;

      const updates: any = {};

      const completedCount = allSubTasks.filter(t => t.status === 'Completed').length;
      updates.percentComplete = Math.round((completedCount / allSubTasks.length) * 100);

      const withPlannedStart = allSubTasks
        .filter(t => t.plannedStartDate)
        .map(t => new Date(t.plannedStartDate!).getTime());
      if (withPlannedStart.length > 0) {
        updates.plannedStartDate = new Date(Math.min(...withPlannedStart));
      }

      const withPlannedEnd = allSubTasks
        .filter(t => t.plannedEndDate)
        .map(t => new Date(t.plannedEndDate!).getTime());
      if (withPlannedEnd.length > 0) {
        updates.plannedEndDate = new Date(Math.max(...withPlannedEnd));
      }

      const withActualStart = allSubTasks
        .filter(t => t.actualStartDate)
        .map(t => new Date(t.actualStartDate!).getTime());
      if (withActualStart.length > 0) {
        updates.actualStartDate = new Date(Math.min(...withActualStart));
      }

      const allCompleted = allSubTasks.every(t => t.status === 'Completed');
      const anyInProgress = allSubTasks.some(t => t.status === 'In Progress' || t.status === 'Completed');
      const withActualEnd = allSubTasks
        .filter(t => t.actualEndDate)
        .map(t => new Date(t.actualEndDate!).getTime());

      if (allCompleted) {
        updates.status = 'Completed';
        if (withActualEnd.length > 0) {
          updates.actualEndDate = new Date(Math.max(...withActualEnd));
        } else {
          updates.actualEndDate = new Date();
        }
      } else if (anyInProgress || withActualStart.length > 0) {
        updates.status = 'In Progress';
        updates.actualEndDate = null;
      }

      if (Object.keys(updates).length > 0) {
        await storage.updateStage(stageId, updates);
      }

      await updateSubtaskSlaStatuses(stageId, storage);

      const stageRecord = await storage.getStage(stageId);
      if (stageRecord?.projectId) {
        const projectStages = await storage.getProjectStages(stageRecord.projectId);
        if (projectStages.length > 0) {
          const avgPercent = Math.round(
            projectStages.reduce((sum, s) => sum + (s.percentComplete || 0), 0) / projectStages.length
          );
          const projectUpdates: any = { percentComplete: avgPercent, updatedAt: new Date() };

          const stagePlannedStarts = projectStages
            .filter(s => s.plannedStartDate)
            .map(s => new Date(s.plannedStartDate!).getTime());
          if (stagePlannedStarts.length > 0) {
            projectUpdates.plannedStartDate = new Date(Math.min(...stagePlannedStarts));
          }

          const stagePlannedEnds = projectStages
            .filter(s => s.plannedEndDate)
            .map(s => new Date(s.plannedEndDate!).getTime());
          if (stagePlannedEnds.length > 0) {
            projectUpdates.plannedEndDate = new Date(Math.max(...stagePlannedEnds));
          }

          const stageActualStarts = projectStages
            .filter(s => s.actualStartDate)
            .map(s => new Date(s.actualStartDate!).getTime());
          if (stageActualStarts.length > 0) {
            projectUpdates.actualStartDate = new Date(Math.min(...stageActualStarts));
          }

          const allStagesCompleted = projectStages.every(s => s.status === 'Completed');
          const stageActualEnds = projectStages
            .filter(s => s.actualEndDate)
            .map(s => new Date(s.actualEndDate!).getTime());
          if (allStagesCompleted && stageActualEnds.length > 0) {
            projectUpdates.actualEndDate = new Date(Math.max(...stageActualEnds));
          }

          await db.update(projects).set(projectUpdates).where(eq(projects.id, stageRecord.projectId));
        }
      }
    } catch (err) {
      console.error("Error syncing stage dates/status:", err);
    }
  }

  app.post("/api/stages/:stageId/subtasks", isAuthenticated, canEdit, async (req, res) => {
    try {
      const stageId = Number(req.params.stageId);
      const stage = await storage.getStage(stageId);
      if (!stage) return res.status(404).json({ message: "Stage not found" });
      const body = { ...req.body };
      const dateFields = ['plannedStartDate', 'plannedEndDate', 'actualStartDate', 'actualEndDate'];
      for (const f of dateFields) {
        if (body[f] && typeof body[f] === 'string') {
          body[f] = new Date(body[f]);
        } else if (body[f] === '' || body[f] === undefined) {
          body[f] = null;
        }
      }
      const numericFields = ['estimatedCost', 'actualCost', 'slaWorkingDays', 'percentComplete'];
      for (const f of numericFields) {
        if (body[f] === '' || body[f] === undefined) {
          body[f] = null;
        }
      }
      if (body.assigneeEmail && !body.externalToken) {
        body.externalToken = crypto.randomUUID();
      }
      const subTask = await storage.createSubTask({ ...body, stageId, projectId: stage.projectId });
      if (subTask.assignee) {
        await notifyAssignee(subTask.assignee, subTask.name, stageId, stage.projectId, subTask.id);
      }
      if (subTask.assigneeEmail && subTask.externalToken) {
        const project = await storage.getProject(stage.projectId);
        sendTaskAssignmentEmail({
          recipientEmail: subTask.assigneeEmail,
          recipientName: subTask.assignee || "External Assignee",
          projectName: project?.name || "Project",
          projectId: stage.projectId,
          taskName: subTask.name,
          taskId: subTask.id,
          stageName: stage.name,
          externalToken: subTask.externalToken,
        }).catch(() => {});
      }
      await syncStageDatesAndStatus(stageId);
      res.status(201).json(subTask);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      console.error("Error creating sub-task:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put("/api/subtasks/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const existing = await storage.getSubTask(Number(req.params.id));
      const body = { ...req.body };
      const dateFields = ['plannedStartDate', 'plannedEndDate', 'actualStartDate', 'actualEndDate'];
      for (const f of dateFields) {
        if (body[f] && typeof body[f] === 'string') {
          body[f] = new Date(body[f]);
        } else if (body[f] === '') {
          body[f] = null;
        }
      }
      const numericFields = ['estimatedCost', 'actualCost', 'slaWorkingDays', 'percentComplete'];
      for (const f of numericFields) {
        if (body[f] === '' || body[f] === undefined) {
          body[f] = null;
        }
      }
      if (body.status === 'Completed' && !body.actualEndDate && existing?.status !== 'Completed') {
        body.actualEndDate = new Date();
      }
      if (body.status === 'In Progress' && !body.actualStartDate && !existing?.actualStartDate) {
        body.actualStartDate = new Date();
      }
      if (body.assigneeEmail && body.assigneeEmail !== existing?.assigneeEmail) {
        body.externalToken = crypto.randomUUID();
      }
      const subTask = await storage.updateSubTask(Number(req.params.id), body);
      if (subTask.assignee && subTask.assignee !== existing?.assignee) {
        const stage = existing?.stageId ? await storage.getStage(existing.stageId) : null;
        await notifyAssignee(subTask.assignee, subTask.name, existing?.stageId || 0, stage?.projectId, subTask.id);
      }
      if (subTask.assigneeEmail && subTask.externalToken && subTask.assigneeEmail !== existing?.assigneeEmail) {
        const stage = existing?.stageId ? await storage.getStage(existing.stageId) : null;
        const project = stage?.projectId ? await storage.getProject(stage.projectId) : null;
        sendTaskAssignmentEmail({
          recipientEmail: subTask.assigneeEmail,
          recipientName: subTask.assignee || "External Assignee",
          projectName: project?.name || "Project",
          projectId: stage?.projectId || 0,
          taskName: subTask.name,
          taskId: subTask.id,
          stageName: stage?.name || "Stage",
          externalToken: subTask.externalToken,
        }).catch(() => {});
      }
      if (existing?.stageId) {
        await syncStageDatesAndStatus(existing.stageId);
      }
      res.json(subTask);
    } catch (error) {
      console.error("Error updating sub-task:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/subtasks/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const existing = await storage.getSubTask(Number(req.params.id));
      const stageIdToSync = existing?.stageId;
      await storage.deleteSubTask(Number(req.params.id));
      if (stageIdToSync) {
        await syncStageDatesAndStatus(stageIdToSync);
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting sub-task:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/projects/:projectId/risks", isAuthenticated, async (req, res) => {
    try {
      const risks = await storage.getProjectRisks(Number(req.params.projectId));
      res.json(risks);
    } catch (error) {
      console.error("Error fetching project risks:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/projects/:projectId/risks", isAuthenticated, canEdit, async (req, res) => {
    try {
      const projectId = Number(req.params.projectId);
      const risk = await storage.createProjectRisk({ ...req.body, projectId });
      res.status(201).json(risk);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      console.error("Error creating project risk:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put("/api/risks/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const risk = await storage.updateProjectRisk(Number(req.params.id), req.body);
      res.json(risk);
    } catch (error) {
      console.error("Error updating project risk:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/risks/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      await storage.deleteProjectRisk(Number(req.params.id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting project risk:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/me/role", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.id;
      const role = await storage.getUserRole(userId);
      res.json({ role });
    } catch (error) {
      console.error("Error fetching user role:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/projects/:projectId/penalties", isAuthenticated, async (req, res) => {
    try {
      const penalties = await storage.getContractorPenalties(Number(req.params.projectId));
      res.json(penalties);
    } catch (error) {
      console.error("Error fetching penalties:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/projects/:projectId/penalties", isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const projectId = Number(req.params.projectId);
      const penalty = await storage.createContractorPenalty({ ...req.body, projectId });
      const { userId, userName } = getUserInfo(req);
      await storage.createActivityLog({ userId, userName, action: "create", entityType: "penalty", entityId: penalty.id, details: `Created penalty rule for contractor "${penalty.contractorName}"` });
      res.status(201).json(penalty);
    } catch (err) {
      console.error("Error creating penalty:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put("/api/penalties/:id", isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const penalty = await storage.updateContractorPenalty(Number(req.params.id), req.body);
      res.json(penalty);
    } catch (error) {
      console.error("Error updating penalty:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/penalties/:id", isAuthenticated, canEdit, async (req: any, res) => {
    try {
      await storage.deleteContractorPenalty(Number(req.params.id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting penalty:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/notifications", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.id;
      const notifs = await storage.getNotifications(userId);
      res.json(notifs);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch("/api/notifications/:id/read", isAuthenticated, async (req: any, res) => {
    try {
      const notifId = Number(req.params.id);
      const userId = req.user?.id;
      const userNotifs = await storage.getNotifications(userId);
      const owns = userNotifs.some((n: any) => n.id === notifId);
      if (!owns) return res.status(403).json({ message: "Cannot modify another user's notification" });
      await storage.markNotificationRead(notifId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error marking notification read:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch("/api/notifications/read-all", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.id;
      await storage.markAllNotificationsRead(userId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error marking all notifications read:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/templates", isAuthenticated, async (req, res) => {
    try {
      const templates = await storage.getProjectTemplates();
      res.json(templates);
    } catch (error) {
      console.error("Error fetching templates:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/templates", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { userId } = getUserInfo(req);
      const template = await storage.createProjectTemplate({ ...req.body, createdBy: userId });
      res.status(201).json(template);
    } catch (err) {
      console.error("Error creating template:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/templates/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      await storage.deleteProjectTemplate(Number(req.params.id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting template:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/projects/:projectId/validate-activation", isAuthenticated, async (req, res) => {
    try {
      const project = await storage.getProject(Number(req.params.projectId));
      if (!project) return res.status(404).json({ message: "Project not found" });
      const issues: string[] = [];
      if (!project.stakeholders || project.stakeholders.length === 0) {
        issues.push("At least one stakeholder must be assigned");
      }
      if (!project.stages || project.stages.length === 0) {
        issues.push("At least one stage must be defined");
      }
      res.json({ valid: issues.length === 0, issues });
    } catch (error) {
      console.error("Error validating activation:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/alerts/run-sla-check", isAuthenticated, async (_req: any, res) => {
    try {
      const result = await runSlaCheckAllProjects();
      res.json(result);
    } catch (error) {
      console.error("Error running SLA check:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/projects/:projectId/check-sla", isAuthenticated, async (req, res) => {
    try {
      const results = await runSlaCheck(Number(req.params.projectId), storage);
      res.json(results);
    } catch (error) {
      console.error("Error checking SLA:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/admin/reset-data", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { scope } = req.body || {};
      if (scope === "all") {
        await db.delete(subTasks);
        await db.delete(contractorPenalties);
        await db.delete(financialImpacts);
        await db.delete(projectRisks);
        await db.delete(alerts);
        await db.delete(comments);
        await db.delete(stages);
        await db.delete(projectStakeholders);
        await db.delete(notifications);
        await db.delete(activityLogs);
        await db.delete(projects);
        await db.delete(stakeholders);
        await db.delete(projectTemplates);
        const { userId, userName } = getUserInfo(req);
        await storage.createActivityLog({ userId, userName, action: "Reset All Data", entityType: "system", details: "All project data cleared for production readiness" });
        res.json({ message: "All data has been cleared successfully" });
      } else if (scope === "projects") {
        await db.delete(subTasks);
        await db.delete(contractorPenalties);
        await db.delete(financialImpacts);
        await db.delete(projectRisks);
        await db.delete(alerts);
        await db.delete(comments);
        await db.delete(stages);
        await db.delete(projectStakeholders);
        await db.delete(notifications);
        await db.delete(projects);
        const { userId, userName } = getUserInfo(req);
        await storage.createActivityLog({ userId, userName, action: "Reset Projects", entityType: "system", details: "All projects and related data cleared" });
        res.json({ message: "All projects and related data have been cleared" });
      } else if (scope === "logs") {
        await db.delete(activityLogs);
        await db.delete(notifications);
        const { userId, userName } = getUserInfo(req);
        await storage.createActivityLog({ userId, userName, action: "Reset Logs", entityType: "system", details: "Activity logs and notifications cleared" });
        res.json({ message: "Activity logs and notifications have been cleared" });
      } else {
        res.status(400).json({ message: "Invalid scope. Use 'all', 'projects', or 'logs'" });
      }
    } catch (error: any) {
      console.error("Reset data error:", error);
      res.status(500).json({ message: error.message || "Failed to reset data" });
    }
  });

  app.post("/api/projects/:id/clone", isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const sourceId = Number(req.params.id);
      const source = await storage.getProject(sourceId);
      if (!source) return res.status(404).json({ message: "Project not found" });

      const allProjects = await storage.getProjects();
      const year = new Date().getFullYear();
      const yearProjects = allProjects.filter(p => p.projectId.includes(`PRJ-${year}`));
      const maxNum = yearProjects.reduce((max, p) => {
        const match = p.projectId.match(/PRJ-\d+-(\d+)/);
        return match ? Math.max(max, parseInt(match[1], 10)) : max;
      }, 0);
      const newProjectId = `PRJ-${year}-${String(maxNum + 1).padStart(3, '0')}`;

      const { userId, userName } = getUserInfo(req);
      const newProject = await storage.createProject({
        projectId: newProjectId,
        name: `Copy of ${source.name}`,
        businessUnit: source.businessUnit,
        projectType: source.projectType,
        priority: source.priority,
        sponsor: source.sponsor,
        pmoOwner: source.pmoOwner,
        location: source.location,
        targetGoLiveDate: source.targetGoLiveDate,
        plannedStartDate: source.plannedStartDate,
        plannedEndDate: source.plannedEndDate,
        actualStartDate: null,
        actualEndDate: null,
        approvedBudget: source.approvedBudget,
        actualCost: "0",
        percentComplete: 0,
        status: "Pending",
        ragStatus: "Green",
        description: source.description,
        createdBy: userId,
      } as any);

      if (source.stages && source.stages.length > 0) {
        for (const stage of source.stages) {
          await storage.createStage(newProject.id, {
            name: stage.name,
            sequence: stage.sequence,
            ownerId: stage.ownerId,
            slaWorkingDays: stage.slaWorkingDays,
            plannedStartDate: stage.plannedStartDate,
            plannedEndDate: stage.plannedEndDate,
            actualStartDate: null,
            actualEndDate: null,
            status: "Pending",
            percentComplete: 0,
            delayDays: 0,
            delayReason: null,
            responsibleParty: stage.responsibleParty,
          } as any);
        }
      }

      if (source.stakeholders && source.stakeholders.length > 0) {
        for (const ps of source.stakeholders) {
          await storage.addProjectStakeholder(newProject.id, {
            stakeholderId: ps.stakeholderId,
            responsibility: ps.responsibility,
            slaWorkingDays: ps.slaWorkingDays,
            escalationLevel: ps.escalationLevel,
          } as any);
        }
      }

      await storage.createActivityLog({
        userId,
        userName,
        action: "clone",
        entityType: "project",
        entityId: newProject.id,
        details: `Cloned from project "${source.name}" (${source.projectId})`,
      });

      const fullProject = await storage.getProject(newProject.id);
      res.status(201).json(fullProject);
    } catch (err) {
      console.error("Error cloning project:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/projects/:projectId/activity-logs", isAuthenticated, async (req: any, res) => {
    try {
      const projectId = Number(req.params.projectId);
      const allLogs = await db
        .select()
        .from(activityLogs)
        .where(and(eq(activityLogs.entityType, "project"), eq(activityLogs.entityId, projectId)))
        .orderBy(desc(activityLogs.createdAt));
      res.json(allLogs);
    } catch (error) {
      console.error("Error fetching project activity logs:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // AI Routes
  app.post("/api/ai/risk-prediction/:projectId", isAuthenticated, async (req: any, res) => {
    try {
      const project = await storage.getProject(Number(req.params.projectId));
      if (!project) return res.status(404).json({ message: "Project not found" });
      const result = await generateRiskPrediction(project);
      res.json(result);
    } catch (err) {
      console.error("AI risk prediction error:", err);
      res.status(500).json({ message: "Failed to generate risk prediction" });
    }
  });

  app.post("/api/ai/delay-analysis/:projectId/:stageId", isAuthenticated, async (req: any, res) => {
    try {
      const project = await storage.getProject(Number(req.params.projectId));
      if (!project) return res.status(404).json({ message: "Project not found" });
      const stage = project.stages?.find(s => s.id === Number(req.params.stageId));
      if (!stage) return res.status(404).json({ message: "Stage not found" });
      const result = await generateDelayAnalysis(project, stage);
      res.json(result);
    } catch (err) {
      console.error("AI delay analysis error:", err);
      res.status(500).json({ message: "Failed to generate delay analysis" });
    }
  });

  app.post("/api/ai/delay-analysis/:projectId", isAuthenticated, async (req: any, res) => {
    try {
      const project = await storage.getProject(Number(req.params.projectId));
      if (!project) return res.status(404).json({ message: "Project not found" });
      const delayedStages = (project.stages || []).filter(
        s => s.status === "In Progress" || s.status === "Delayed" || (s.delayDays && s.delayDays > 0)
      );
      const stageToAnalyze = delayedStages.length > 0 ? delayedStages[0] : (project.stages || [])[0];
      const result = await generateDelayAnalysis(project, stageToAnalyze || undefined);
      res.json(result);
    } catch (err) {
      console.error("AI delay analysis error:", err);
      res.status(500).json({ message: "Failed to generate delay analysis" });
    }
  });

  app.post("/api/ai/executive-summary", isAuthenticated, async (req: any, res) => {
    try {
      const projects = await storage.getProjects();
      const stats = await storage.getDashboardStats();
      const projectId = req.body.projectId ? Number(req.body.projectId) : undefined;
      const result = await generateExecutiveSummary(projects, stats, projectId);
      res.json({ summary: result });
    } catch (err) {
      console.error("AI executive summary error:", err);
      res.status(500).json({ message: "Failed to generate executive summary" });
    }
  });

  app.post("/api/ai/sla-forecast/:projectId", isAuthenticated, async (req: any, res) => {
    try {
      const project = await storage.getProject(Number(req.params.projectId));
      if (!project) return res.status(404).json({ message: "Project not found" });
      const result = await generateSlaForecast(project);
      res.json(result);
    } catch (err) {
      console.error("AI SLA forecast error:", err);
      res.status(500).json({ message: "Failed to generate SLA forecast" });
    }
  });

  app.post("/api/ai/query", isAuthenticated, async (req: any, res) => {
    try {
      const { question } = req.body;
      if (!question) return res.status(400).json({ message: "Question is required" });
      const projects = await storage.getProjects();
      const stats = await storage.getDashboardStats();
      const answer = await queryProjects(question, projects, stats);
      res.json({ answer });
    } catch (err) {
      console.error("AI query error:", err);
      res.status(500).json({ message: "Failed to process query" });
    }
  });

  app.post("/api/ai/budget-analysis/:projectId", isAuthenticated, async (req: any, res) => {
    try {
      const project = await storage.getProject(Number(req.params.projectId));
      if (!project) return res.status(404).json({ message: "Project not found" });
      const result = await generateBudgetAnalysis(project);
      res.json(result);
    } catch (err) {
      console.error("AI budget analysis error:", err);
      res.status(500).json({ message: "Failed to generate budget analysis" });
    }
  });

  app.post("/api/ai/parse-action", isAuthenticated, async (req: any, res) => {
    try {
      const { text } = req.body;
      if (!text) return res.status(400).json({ message: "Text is required" });
      const allProjects = await storage.getProjects();
      const parsed = await parseActionFromText(text, allProjects);
      if (parsed.intent === "query") {
        const stats = await storage.getDashboardStats();
        const answer = await queryProjects(text, allProjects, stats);
        return res.json({ ...parsed, answer });
      }
      res.json(parsed);
    } catch (err) {
      console.error("AI parse action error:", err);
      res.status(500).json({ message: "Failed to parse action" });
    }
  });

  app.post("/api/ai/execute-action", isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const { intent, projectId, stageId, parameters } = req.body;
      const { userId, userName } = getUserInfo(req);

      const allowedIntents = ["add_cost", "update_project", "update_stage", "add_comment", "add_risk"];
      if (!intent || !projectId || !allowedIntents.includes(intent)) {
        return res.status(400).json({ message: "Valid intent and projectId are required" });
      }

      const project = await storage.getProject(projectId);
      if (!project) return res.status(404).json({ message: "Project not found" });

      if (intent === "add_cost" && (!parameters?.amount || Number(parameters.amount) <= 0)) {
        return res.status(400).json({ message: "Valid positive amount is required for cost entries" });
      }
      if (intent === "add_comment" && !parameters?.content?.trim()) {
        return res.status(400).json({ message: "Comment content is required" });
      }

      let result: any = {};

      switch (intent) {
        case "add_cost": {
          const [costEntry] = await db.insert(projectCosts).values({
            projectId,
            category: parameters.category || "Other",
            description: parameters.description || "AI-added cost entry",
            amount: String(parameters.amount || 0),
            vendor: parameters.vendor || null,
            invoiceRef: parameters.invoiceRef || null,
            costDate: parameters.costDate ? new Date(parameters.costDate) : new Date(),
            addedBy: userId,
            addedByName: userName,
          }).returning();
          const allCosts = await db.select().from(projectCosts).where(eq(projectCosts.projectId, projectId));
          const total = allCosts.reduce((sum: number, c: any) => sum + Number(c.amount), 0);
          await db.update(projects).set({ actualCost: String(total), updatedAt: new Date() }).where(eq(projects.id, projectId));
          await storage.createActivityLog({
            action: "ai_add_cost",
            entityType: "project",
            entityId: projectId,
            userId,
            userName,
            details: `AI assistant added cost: AED ${parameters.amount} - ${parameters.description}`,
          });
          result = { message: `Cost of AED ${Number(parameters.amount).toLocaleString()} added to "${project.name}"`, costEntry };
          break;
        }
        case "update_project": {
          const updates: any = {};
          if (parameters.status) updates.status = parameters.status;
          if (parameters.ragStatus) updates.ragStatus = parameters.ragStatus;
          if (parameters.percentComplete !== undefined) updates.percentComplete = parameters.percentComplete;
          if (parameters.description) updates.description = parameters.description;
          const updated = await storage.updateProject(projectId, updates);
          await storage.createActivityLog({
            action: "ai_update_project",
            entityType: "project",
            entityId: projectId,
            userId,
            userName,
            details: `AI assistant updated project: ${JSON.stringify(updates)}`,
          });
          result = { message: `Project "${project.name}" updated successfully`, updated };
          break;
        }
        case "update_stage": {
          if (!stageId) return res.status(400).json({ message: "Stage ID is required for stage updates" });
          const stageUpdates: any = {};
          if (parameters.status) stageUpdates.status = parameters.status;
          if (parameters.percentComplete !== undefined) stageUpdates.percentComplete = parameters.percentComplete;
          if (parameters.delayDays !== undefined) stageUpdates.delayDays = parameters.delayDays;
          if (parameters.delayReason) stageUpdates.delayReason = parameters.delayReason;
          if (parameters.responsibleParty) stageUpdates.responsibleParty = parameters.responsibleParty;
          if (parameters.actualStartDate) stageUpdates.actualStartDate = new Date(parameters.actualStartDate);
          if (parameters.actualEndDate) stageUpdates.actualEndDate = new Date(parameters.actualEndDate);
          const updatedStage = await storage.updateStage(stageId, stageUpdates);
          await storage.createActivityLog({
            action: "ai_update_stage",
            entityType: "stage",
            entityId: stageId,
            userId,
            userName,
            details: `AI assistant updated stage: ${JSON.stringify(stageUpdates)}`,
          });
          result = { message: `Stage updated successfully`, updatedStage };
          break;
        }
        case "add_comment": {
          const comment = await storage.createComment({
            projectId,
            userId,
            userName,
            content: parameters.content || "Update via AI assistant",
          });
          await storage.createActivityLog({
            action: "ai_add_comment",
            entityType: "project",
            entityId: projectId,
            userId,
            userName,
            details: `AI assistant added comment to project`,
          });
          result = { message: `Comment added to "${project.name}"`, comment };
          break;
        }
        case "add_risk": {
          const risk = await storage.createProjectRisk({
            projectId,
            riskType: parameters.riskType || "Operational",
            description: parameters.description || "Risk identified via AI",
            likelihood: parameters.likelihood || "Medium",
            impact: parameters.impact || "Medium",
            mitigationPlan: parameters.mitigationPlan || null,
            status: "Open",
            raisedBy: userName,
          });
          await storage.createActivityLog({
            action: "ai_add_risk",
            entityType: "project",
            entityId: projectId,
            userId,
            userName,
            details: `AI assistant added risk: ${parameters.description}`,
          });
          result = { message: `Risk added to "${project.name}"`, risk };
          break;
        }
        default:
          return res.status(400).json({ message: `Unknown action intent: ${intent}` });
      }

      res.json(result);
    } catch (err) {
      console.error("AI execute action error:", err);
      res.status(500).json({ message: "Failed to execute action" });
    }
  });

  app.post("/api/ai/monthly-report", isAuthenticated, async (req: any, res) => {
    try {
      const allProjects = await storage.getProjects();
      const stats = await storage.getDashboardStats();
      const slides = await generateMonthlyReport(allProjects, stats);
      res.json({ slides });
    } catch (err) {
      console.error("AI monthly report error:", err);
      res.status(500).json({ message: "Failed to generate monthly report" });
    }
  });

  // ─── Change Requests ───
  app.get("/api/projects/:projectId/change-requests", isAuthenticated, async (req: any, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const crs = await storage.getProjectChangeRequests(projectId);
      res.json(crs);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch change requests" });
    }
  });

  app.post("/api/projects/:projectId/change-requests", isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const { userId, userName } = getUserInfo(req);
      const body = req.body;
      const validated = insertChangeRequestSchema.parse({
        projectId,
        requestedBy: userId,
        requestedByName: userName,
        title: body.title,
        description: body.description,
        changeType: body.changeType,
        status: "Submitted",
        priority: body.priority || "Medium",
        impactOnCost: body.impactOnCost || null,
        impactOnScheduleDays: body.impactOnScheduleDays || null,
        justification: body.justification || null,
      });
      const cr = await storage.createChangeRequest(validated);
      await storage.createActivityLog({
        userId,
        userName,
        action: "create",
        entityType: "change_request",
        entityId: cr.id,
        details: `Created change request "${cr.title}" for project #${projectId}`,
      });
      res.status(201).json(cr);
    } catch (err) {
      console.error("Error creating change request:", err);
      res.status(500).json({ message: "Failed to create change request" });
    }
  });

  app.put("/api/change-requests/:id", isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const { userId, userName } = getUserInfo(req);
      const updates = req.body;
      const cr = await storage.updateChangeRequest(id, updates);
      await storage.createActivityLog({
        userId,
        userName,
        action: "update",
        entityType: "change_request",
        entityId: id,
        details: `Updated change request "${cr.title}"`,
      });
      res.json(cr);
    } catch (err) {
      res.status(500).json({ message: "Failed to update change request" });
    }
  });

  app.put("/api/change-requests/:id/approve", isAuthenticated, isRole("admin", "pmo_manager"), async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const { userId, userName } = getUserInfo(req);
      const { status, approverNotes } = req.body;
      if (!["Approved", "Rejected"].includes(status)) {
        return res.status(400).json({ message: "Status must be Approved or Rejected" });
      }
      const cr = await storage.updateChangeRequest(id, {
        status,
        approverNotes: approverNotes || null,
        approvedBy: userId,
        approvedByName: userName,
        approvedAt: new Date(),
      });
      await storage.createActivityLog({
        userId,
        userName,
        action: status === "Approved" ? "approve" : "reject",
        entityType: "change_request",
        entityId: id,
        details: `${status} change request "${cr.title}"${approverNotes ? `: ${approverNotes}` : ""}`,
      });
      res.json(cr);
    } catch (err) {
      res.status(500).json({ message: "Failed to approve/reject change request" });
    }
  });

  app.delete("/api/change-requests/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const { userId, userName } = getUserInfo(req);
      await storage.deleteChangeRequest(id);
      await storage.createActivityLog({
        userId,
        userName,
        action: "delete",
        entityType: "change_request",
        entityId: id,
        details: `Deleted change request #${id}`,
      });
      res.json({ message: "Change request deleted" });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete change request" });
    }
  });

  // ─── Cost Forecasts (AI-powered) ───
  app.get("/api/projects/:projectId/cost-forecasts", isAuthenticated, async (req: any, res) => {
    try {
      const projectId = Number(req.params.projectId);
      const forecasts = await storage.getProjectCostForecasts(projectId);
      res.json(forecasts);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch cost forecasts" });
    }
  });

  app.post("/api/projects/:projectId/cost-forecasts/generate", isAuthenticated, async (req: any, res) => {
    try {
      const projectId = Number(req.params.projectId);
      const project = await storage.getProject(projectId);
      if (!project) return res.status(404).json({ message: "Project not found" });

      const aiForecasts = await generateCostForecasts(project);
      const created = [];

      for (const fc of aiForecasts) {
        const stageMatch = fc.relatedStageName
          ? (project.stages || []).find(s => s.name === fc.relatedStageName)
          : undefined;
        const subTaskMatch = fc.relatedSubTaskName && stageMatch
          ? (stageMatch.subTasks || []).find(t => t.name === fc.relatedSubTaskName)
          : undefined;

        const forecast = await storage.createCostForecast({
          projectId,
          stageId: stageMatch?.id || null,
          subTaskId: subTaskMatch?.id || null,
          costType: fc.costType,
          title: fc.title,
          description: fc.description,
          estimatedAmount: String(fc.estimatedAmount),
          triggerDate: fc.triggerDate ? new Date(fc.triggerDate) : null,
          urgency: fc.urgency,
          status: "Pending",
        });
        created.push(forecast);
      }

      const { userId, userName } = getUserInfo(req);
      await storage.createActivityLog({
        userId,
        userName,
        action: "generate",
        entityType: "cost_forecast",
        entityId: projectId,
        details: `AI generated ${created.length} cost forecasts for project "${project.name}"`,
      });

      if (created.length > 0) {
        await storage.createNotification({
          userId,
          type: "Cost Forecast",
          title: "AI Cost Forecasts Generated",
          message: `${created.length} potential upcoming costs identified for "${project.name}". Review and approve to add to financial impacts.`,
          link: `/projects/${projectId}`,
        });
      }

      res.json(created);
    } catch (err) {
      console.error("Cost forecast generation error:", err);
      res.status(500).json({ message: "Failed to generate cost forecasts" });
    }
  });

  app.put("/api/cost-forecasts/:id/approve", isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const { userId, userName } = getUserInfo(req);
      const forecasts = await db.select().from(costForecasts).where(eq(costForecasts.id, id));
      const forecast = forecasts[0];
      if (!forecast) return res.status(404).json({ message: "Cost forecast not found" });
      if (forecast.status !== "Pending") return res.status(400).json({ message: "Forecast already processed" });

      const fi = await storage.createFinancialImpact(forecast.projectId, {
        impactType: forecast.costType,
        totalCost: forecast.estimatedAmount,
        description: `[AI Forecast] ${forecast.title}: ${forecast.description}`,
        isRecoverable: false,
        stageId: forecast.stageId,
      });

      const updated = await storage.updateCostForecast(id, {
        status: "Approved",
        approvedBy: userId,
        approvedByName: userName,
        approvedAt: new Date(),
        financialImpactId: fi.id,
      });

      await storage.createActivityLog({
        userId,
        userName,
        action: "approve",
        entityType: "cost_forecast",
        entityId: id,
        details: `Approved cost forecast "${forecast.title}" (AED ${forecast.estimatedAmount}) → Financial Impact #${fi.id}`,
      });

      res.json({ forecast: updated, financialImpact: fi });
    } catch (err) {
      console.error("Cost forecast approval error:", err);
      res.status(500).json({ message: "Failed to approve cost forecast" });
    }
  });

  app.put("/api/cost-forecasts/:id/dismiss", isAuthenticated, canEdit, async (req: any, res) => {
    try {
      const id = Number(req.params.id);
      const { userId, userName } = getUserInfo(req);
      const { reason } = req.body;
      const updated = await storage.updateCostForecast(id, {
        status: "Dismissed",
        dismissedReason: reason || null,
      });
      await storage.createActivityLog({
        userId,
        userName,
        action: "dismiss",
        entityType: "cost_forecast",
        entityId: id,
        details: `Dismissed cost forecast "${updated.title}"${reason ? `: ${reason}` : ""}`,
      });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: "Failed to dismiss cost forecast" });
    }
  });

  // ─── Resource Utilization ───
  app.get("/api/resource-utilization", isAuthenticated, async (req: any, res) => {
    try {
      const allProjects = await storage.getProjects();
      const allStakeholders = await storage.getStakeholders();
      const resourceMap = new Map<number, {
        name: string; role: string; type: string; department: string | null; email: string | null;
        totalProjects: number; activeProjects: number; totalStages: number; activeStages: number;
        totalSubTasks: number; inProgressTasks: number; completedTasks: number; overdueTasks: number; delayDays: number;
      }>();

      for (const s of allStakeholders) {
        resourceMap.set(s.id, {
          name: s.name, role: s.role, type: s.type, department: s.department, email: s.email,
          totalProjects: 0, activeProjects: 0, totalStages: 0, activeStages: 0,
          totalSubTasks: 0, inProgressTasks: 0, completedTasks: 0, overdueTasks: 0, delayDays: 0,
        });
      }

      for (const project of allProjects) {
        const isActive = project.status === "In Progress" || project.status === "Active";
        const assignedStakeholderIds = new Set<number>();
        if (project.stakeholders) {
          for (const ps of project.stakeholders) {
            assignedStakeholderIds.add(ps.stakeholderId);
          }
        }
        for (const sid of assignedStakeholderIds) {
          const r = resourceMap.get(sid);
          if (r) {
            r.totalProjects++;
            if (isActive) r.activeProjects++;
          }
        }
        if (project.stages) {
          for (const stage of project.stages) {
            if (stage.ownerId) {
              const r = resourceMap.get(stage.ownerId);
              if (r) {
                r.totalStages++;
                if (stage.status === "In Progress") r.activeStages++;
                r.delayDays += stage.delayDays || 0;
              }
            }
            if (stage.subTasks) {
              for (const task of stage.subTasks) {
                const ownerIds: number[] = [];
                if (stage.ownerId) ownerIds.push(stage.ownerId);
                for (const oid of ownerIds) {
                  const r = resourceMap.get(oid);
                  if (r) {
                    r.totalSubTasks++;
                    if (task.status === "In Progress") r.inProgressTasks++;
                    if (task.status === "Completed") r.completedTasks++;
                    if (task.slaStatus === "Breached") r.overdueTasks++;
                  }
                }
              }
            }
          }
        }
      }

      const resources = Array.from(resourceMap.values())
        .filter(r => r.totalProjects > 0 || r.totalStages > 0)
        .sort((a, b) => b.activeProjects - a.activeProjects);

      res.json(resources);
    } catch (err) {
      console.error("Error computing resource utilization:", err);
      res.status(500).json({ message: "Failed to compute resource utilization" });
    }
  });

  // ─── Audit Trail CSV Export ───
  app.get("/api/activity-logs/export", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const logs = await storage.getActivityLogs();
      const escCsv = (val: any) => {
        const s = String(val ?? "");
        if (s.includes(",") || s.includes('"') || s.includes("\n")) return `"${s.replace(/"/g, '""')}"`;
        return s;
      };
      const header = "Date,User,Action,Entity Type,Entity ID,Details";
      const rows = logs.map(l =>
        [
          l.createdAt ? new Date(l.createdAt).toISOString() : "",
          escCsv(l.userName || l.userId),
          escCsv(l.action),
          escCsv(l.entityType),
          l.entityId ?? "",
          escCsv(l.details),
        ].join(",")
      );
      const csv = [header, ...rows].join("\n");
      const date = new Date().toISOString().split("T")[0];
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename=audit_trail_${date}.csv`);
      res.send("\uFEFF" + csv);
    } catch (err) {
      res.status(500).json({ message: "Failed to export activity logs" });
    }
  });

  // ─── Delay Forecast ───
  function countWorkingDays(start: Date, end: Date): number {
    let count = 0;
    const d = new Date(start);
    while (d <= end) {
      const dow = d.getDay();
      if (dow !== 0 && dow !== 6) count++;
      d.setDate(d.getDate() + 1);
    }
    return count;
  }

  function addWorkingDays(start: Date, days: number): Date {
    const d = new Date(start);
    let added = 0;
    while (added < days) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() !== 0 && d.getDay() !== 6) added++;
    }
    return d;
  }

  app.get("/api/delay-forecast", isAuthenticated, async (req: any, res) => {
    try {
      const allProjects = await storage.getProjects();
      const forecasts: any[] = [];
      const now = new Date();

      for (const project of allProjects) {
        if (project.status === "Completed" || project.status === "Cancelled") continue;
        if (!project.stages) continue;
        for (const stage of project.stages) {
          if (stage.status === "Completed" || stage.status === "Cancelled" || stage.status === "Pending") continue;
          const stageStart = stage.actualStartDate || stage.plannedStartDate;
          const stageEnd = stage.plannedEndDate;
          if (!stageStart || !stageEnd) continue;

          const totalPlannedDays = countWorkingDays(new Date(stageStart), new Date(stageEnd));
          const elapsedDays = countWorkingDays(new Date(stageStart), now);
          const pct = stage.percentComplete || 0;
          const velocity = pct / Math.max(elapsedDays, 1);
          const estimatedTotalDays = velocity > 0 ? Math.ceil(100 / velocity) : totalPlannedDays * 2;
          const slaRemainingDays = Math.max(0, totalPlannedDays - elapsedDays);
          const estimatedRemainingDays = Math.max(0, estimatedTotalDays - elapsedDays);

          let riskLevel = "Low";
          if (estimatedRemainingDays > slaRemainingDays * 1.5) riskLevel = "Critical";
          else if (estimatedRemainingDays > slaRemainingDays * 1.2) riskLevel = "High";
          else if (estimatedRemainingDays > slaRemainingDays) riskLevel = "Medium";

          const predictedEndDate = addWorkingDays(new Date(stageStart), estimatedTotalDays);

          forecasts.push({
            projectId: project.id,
            projectName: project.name,
            stageId: stage.id,
            stageName: stage.name,
            percentComplete: pct,
            velocity: Math.round(velocity * 100) / 100,
            totalPlannedDays,
            elapsedDays,
            estimatedTotalDays,
            slaRemainingDays,
            estimatedRemainingDays,
            riskLevel,
            predictedEndDate: predictedEndDate.toISOString().split("T")[0],
            plannedEndDate: new Date(stageEnd).toISOString().split("T")[0],
          });
        }
      }

      const riskOrder: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };
      forecasts.sort((a, b) => (riskOrder[a.riskLevel] ?? 4) - (riskOrder[b.riskLevel] ?? 4));
      res.json(forecasts);
    } catch (err) {
      console.error("Error computing delay forecast:", err);
      res.status(500).json({ message: "Failed to compute delay forecast" });
    }
  });

  // ─── Dashboard Widgets ───
  app.get("/api/dashboard/widgets", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.id || req.user?.claims?.sub;
      const widgets = await storage.getUserDashboardWidgets(userId);
      res.json(widgets);
    } catch (err) {
      res.status(500).json({ message: "Failed to get dashboard widgets" });
    }
  });

  app.put("/api/dashboard/widgets", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.id || req.user?.claims?.sub;
      const widgets = req.body;
      if (!Array.isArray(widgets)) return res.status(400).json({ message: "Expected array of widgets" });
      const saved = await storage.saveUserDashboardWidgets(userId, widgets);
      res.json(saved);
    } catch (err) {
      res.status(500).json({ message: "Failed to save dashboard widgets" });
    }
  });

  await seedDatabase();

  setTimeout(() => {
    runSlaCheckAllProjects().then(r => {
      if (r.checkedProjects > 0) console.log(`[SLA Engine] Startup check: ${r.checkedProjects} projects scanned, ${r.alertsCreated} alerts created`);
    });
  }, 5000);

  setInterval(() => {
    runSlaCheckAllProjects();
  }, 4 * 60 * 60 * 1000);

  return httpServer;
}

async function ensureAdminUser() {
  const allUsers = await db.select().from(users);
  const hasAdmin = allUsers.some(u => u.username === "admin");
  if (!hasAdmin) {
    const hashedPassword = await bcrypt.hash("admin123", 10);
    const [adminUser] = await db.insert(users).values({
      username: "admin",
      password: hashedPassword,
      email: "admin@infratrack.ae",
      firstName: "System",
      lastName: "Administrator",
    }).returning();
    await db.insert(userRoles).values({
      userId: adminUser.id,
      role: "admin",
    }).onConflictDoNothing();
    console.log("Default admin user created");
  }
}

async function seedDatabase() {
  try {
    await ensureAdminUser();

    const existingProjects = await storage.getProjects();
    if (existingProjects.length > 0) {
      console.log("Database already seeded, skipping...");
      return;
    }

    console.log("Seeding database with sample data...");

    const stakeholder1 = await storage.createStakeholder({
      name: "Ahmed Al Mansouri",
      role: "Project Manager",
      type: "Internal",
      email: "ahmed.almansouri@company.ae",
      phone: "+971 50 123 4567",
      department: "PMO",
    });

    const stakeholder2 = await storage.createStakeholder({
      name: "Sarah Johnson",
      role: "IT Lead",
      type: "Internal",
      email: "sarah.johnson@company.ae",
      department: "IT",
    });

    const stakeholder3 = await storage.createStakeholder({
      name: "Gulf Construction LLC",
      role: "Main Contractor",
      type: "External",
      email: "info@gulfconstruction.ae",
      phone: "+971 4 567 8900",
      department: "Contractors",
    });

    const stakeholder4 = await storage.createStakeholder({
      name: "Mohammed Hassan",
      role: "Procurement Manager",
      type: "Internal",
      email: "mohammed.hassan@company.ae",
      department: "Procurement",
    });

    const stakeholder5 = await storage.createStakeholder({
      name: "Fatima Ali",
      role: "Finance Controller",
      type: "Internal",
      email: "fatima.ali@company.ae",
      department: "Finance",
    });

    const project1 = await storage.createProject({
      projectId: "PRJ-2026-001",
      name: "Dubai Marina Office Fitout",
      businessUnit: "Commercial Real Estate",
      projectType: "Fitout",
      priority: "Critical",
      sponsor: "Abdullah Sheikh",
      pmoOwner: "Ahmed Al Mansouri",
      plannedStartDate: new Date("2026-01-15"),
      plannedEndDate: new Date("2026-06-30"),
      actualStartDate: new Date("2026-01-20"),
      approvedBudget: "2500000",
      status: "In Progress",
      ragStatus: "Amber",
      description: "Complete office fitout for new Dubai Marina headquarters including IT infrastructure, furniture, and branding",
    });

    const project2 = await storage.createProject({
      projectId: "PRJ-2026-002",
      name: "Data Center Upgrade",
      businessUnit: "IT Infrastructure",
      projectType: "IT Infrastructure",
      priority: "High",
      sponsor: "Sarah Johnson",
      pmoOwner: "Ahmed Al Mansouri",
      plannedStartDate: new Date("2026-02-01"),
      plannedEndDate: new Date("2026-08-31"),
      actualStartDate: new Date("2026-02-01"),
      approvedBudget: "5000000",
      status: "In Progress",
      ragStatus: "Green",
      description: "Upgrade data center cooling systems and add redundant power supply",
    });

    const project3 = await storage.createProject({
      projectId: "PRJ-2026-003",
      name: "Retail Branch Expansion - Abu Dhabi",
      businessUnit: "Retail Operations",
      projectType: "Infrastructure",
      priority: "Medium",
      sponsor: "Khalid Rahman",
      pmoOwner: "Ahmed Al Mansouri",
      plannedStartDate: new Date("2026-03-01"),
      plannedEndDate: new Date("2026-09-30"),
      approvedBudget: "1800000",
      status: "Pending",
      ragStatus: "Green",
      description: "Open 3 new retail branches in Abu Dhabi with full infrastructure setup",
    });

    await storage.addProjectStakeholder(project1.id, {
      stakeholderId: stakeholder1.id,
      responsibility: "Overall project management and coordination",
      slaWorkingDays: 1,
      escalationLevel: 1,
    });

    await storage.addProjectStakeholder(project1.id, {
      stakeholderId: stakeholder2.id,
      responsibility: "IT systems setup and network infrastructure",
      slaWorkingDays: 10,
      escalationLevel: 2,
    });

    await storage.addProjectStakeholder(project1.id, {
      stakeholderId: stakeholder3.id,
      responsibility: "Construction and fitout execution",
      slaWorkingDays: 90,
      escalationLevel: 2,
    });

    await storage.createStage(project1.id, {
      name: "Budget & Feasibility Approval",
      sequence: 1,
      ownerId: stakeholder5.id,
      slaWorkingDays: 10,
      plannedStartDate: new Date("2026-01-15"),
      plannedEndDate: new Date("2026-01-29"),
      actualStartDate: new Date("2026-01-15"),
      actualEndDate: new Date("2026-01-28"),
      status: "Completed",
      percentComplete: 100,
      delayDays: 0,
    });

    await storage.createStage(project1.id, {
      name: "Procurement & Contracting",
      sequence: 2,
      ownerId: stakeholder4.id,
      slaWorkingDays: 20,
      plannedStartDate: new Date("2026-01-30"),
      plannedEndDate: new Date("2026-02-26"),
      actualStartDate: new Date("2026-01-30"),
      actualEndDate: new Date("2026-03-05"),
      status: "Completed",
      percentComplete: 100,
      delayDays: 5,
      delayReason: "Vendor evaluation took longer than expected due to additional compliance checks",
      responsibleParty: "Procurement",
    });

    await storage.createStage(project1.id, {
      name: "Design & Technical Approvals",
      sequence: 3,
      ownerId: stakeholder2.id,
      slaWorkingDays: 15,
      plannedStartDate: new Date("2026-02-27"),
      plannedEndDate: new Date("2026-03-19"),
      actualStartDate: new Date("2026-03-06"),
      status: "In Progress",
      delayDays: 0,
    });

    await storage.createStage(project1.id, {
      name: "Execution & Milestone Tracking",
      sequence: 4,
      ownerId: stakeholder3.id,
      slaWorkingDays: 90,
      plannedStartDate: new Date("2026-03-20"),
      plannedEndDate: new Date("2026-06-30"),
      status: "Pending",
      delayDays: 0,
    });

    await storage.createStage(project2.id, {
      name: "Technical Design",
      sequence: 1,
      ownerId: stakeholder2.id,
      slaWorkingDays: 30,
      plannedStartDate: new Date("2026-02-01"),
      plannedEndDate: new Date("2026-03-14"),
      actualStartDate: new Date("2026-02-01"),
      status: "In Progress",
      delayDays: 0,
    });

    await storage.createAlert({
      projectId: project1.id,
      stageId: null,
      type: "At Risk",
      severity: "Medium",
      message: "Design approval stage consuming 70% of SLA without formal start",
      isResolved: false,
    });

    await storage.createAlert({
      projectId: project1.id,
      stageId: null,
      type: "SLA Breach",
      severity: "High",
      message: "Procurement stage exceeded SLA by 5 working days",
      isResolved: true,
      resolvedAt: new Date("2026-03-06"),
    });

    await storage.createFinancialImpact(project1.id, {
      stageId: null,
      impactType: "Contractor Standby Cost",
      costPerDay: "5000",
      totalCost: "25000",
      delayDays: 5,
      description: "Contractor standby charges during procurement delay",
      isRecoverable: false,
    });

    await storage.createFinancialImpact(project1.id, {
      stageId: null,
      impactType: "Liquidated Damages",
      totalCost: "50000",
      description: "Potential LD penalty if project completion is delayed beyond June 30",
      isRecoverable: true,
    });

    await storage.createProjectRisk({
      projectId: project1.id,
      riskType: "Rental / Lease Cost",
      description: "Current office lease at Business Bay expires June 30. Any delay beyond project completion extends monthly rent of AED 45,000",
      costPerDay: "1500",
      estimatedTotalCost: "135000",
      likelihood: "High",
      impact: "High",
      status: "Open",
      mitigationPlan: "Negotiate month-to-month extension clause with landlord at 10% premium",
    });

    await storage.createProjectRisk({
      projectId: project1.id,
      riskType: "Contractor Standby",
      description: "Main contractor charges standby fees if project milestones are delayed beyond agreed schedule",
      costPerDay: "5000",
      estimatedTotalCost: "75000",
      likelihood: "Medium",
      impact: "High",
      status: "Open",
      mitigationPlan: "Include buffer in milestone schedule and pre-negotiate standby rate caps",
    });

    await storage.createProjectRisk({
      projectId: project1.id,
      riskType: "Penalty / LD Risk",
      description: "Liquidated damages clause in lease agreement triggers if office not vacated by deadline",
      costPerDay: "3000",
      estimatedTotalCost: "90000",
      likelihood: "Low",
      impact: "High",
      status: "Open",
    });

    console.log("Database seeded successfully!");
  } catch (error) {
    console.error("Error seeding database:", error);
  }
}
