import sgMail from '@sendgrid/mail';
import { db } from "./db";
import { systemSettings, emailApprovalTokens } from "@shared/schema";
import { eq } from "drizzle-orm";
import crypto from "crypto";

let connectionSettings: any;

async function getCredentials() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY
    ? 'repl ' + process.env.REPL_IDENTITY
    : process.env.WEB_REPL_RENEWAL
    ? 'depl ' + process.env.WEB_REPL_RENEWAL
    : null;

  if (!xReplitToken) {
    throw new Error('X-Replit-Token not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=sendgrid',
    {
      headers: {
        'Accept': 'application/json',
        'X-Replit-Token': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  if (!connectionSettings || (!connectionSettings.settings.api_key || !connectionSettings.settings.from_email)) {
    throw new Error('SendGrid not connected');
  }
  return { apiKey: connectionSettings.settings.api_key, email: connectionSettings.settings.from_email };
}

async function getUncachableSendGridClient() {
  const { apiKey, email } = await getCredentials();
  sgMail.setApiKey(apiKey);
  return { client: sgMail, fromEmail: email };
}

export type EmailType =
  | "sla_breach"
  | "sla_warning"
  | "sla_at_risk"
  | "status_change"
  | "rag_alert"
  | "task_assignment"
  | "escalation"
  | "general";

interface EmailAction {
  label: string;
  url: string;
  color?: string;
}

interface EmailPayload {
  to: string;
  recipientName: string;
  type: EmailType;
  subject: string;
  projectName: string;
  projectId: number;
  details: string;
  severity?: "Critical" | "High" | "Medium" | "Low";
  stageName?: string;
  escalationLevel?: number;
  actions?: EmailAction[];
}

function getSeverityColor(severity?: string): string {
  switch (severity) {
    case "Critical": return "#DC2626";
    case "High": return "#EA580C";
    case "Medium": return "#D97706";
    case "Low": return "#2563EB";
    default: return "#7C3AED";
  }
}

function getEmailIcon(type: EmailType): string {
  switch (type) {
    case "sla_breach": return "🚨";
    case "sla_warning": return "⚠️";
    case "sla_at_risk": return "⏱️";
    case "status_change": return "🔄";
    case "rag_alert": return "🔴";
    case "task_assignment": return "📋";
    case "escalation": return "📢";
    default: return "📌";
  }
}

function buildEmailHtml(payload: EmailPayload): string {
  const color = getSeverityColor(payload.severity);
  const icon = getEmailIcon(payload.type);
  const appUrl = process.env.REPLIT_DEV_DOMAIN
    ? `https://${process.env.REPLIT_DEV_DOMAIN}`
    : process.env.REPL_SLUG
    ? `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co`
    : "";
  const projectUrl = appUrl ? `${appUrl}/projects/${payload.projectId}` : "";

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background-color:#f4f4f7;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f7;padding:32px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
          <tr>
            <td style="background-color:#1a1a2e;padding:24px 32px;">
              <h1 style="margin:0;color:#ffffff;font-size:18px;font-weight:600;">Al Naboodah Projects</h1>
              <p style="margin:4px 0 0;color:#a0a0b8;font-size:12px;">Project Management Office</p>
            </td>
          </tr>
          <tr>
            <td style="padding:0;">
              <div style="background-color:${color};padding:16px 32px;">
                <span style="font-size:20px;">${icon}</span>
                <span style="color:#ffffff;font-size:16px;font-weight:600;margin-left:8px;">${payload.subject}</span>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <p style="margin:0 0 16px;color:#374151;font-size:14px;">Dear ${payload.recipientName},</p>
              <p style="margin:0 0 24px;color:#374151;font-size:14px;line-height:1.6;">${payload.details}</p>
              
              <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8f9fc;border-radius:8px;border:1px solid #e5e7eb;margin-bottom:24px;">
                <tr>
                  <td style="padding:16px;">
                    <table width="100%" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding:4px 0;">
                          <span style="color:#6b7280;font-size:12px;">Project</span><br/>
                          <span style="color:#111827;font-size:14px;font-weight:600;">${payload.projectName}</span>
                        </td>
                      </tr>
                      ${payload.stageName ? `
                      <tr>
                        <td style="padding:8px 0 4px;">
                          <span style="color:#6b7280;font-size:12px;">Stage</span><br/>
                          <span style="color:#111827;font-size:14px;">${payload.stageName}</span>
                        </td>
                      </tr>` : ""}
                      ${payload.severity ? `
                      <tr>
                        <td style="padding:8px 0 4px;">
                          <span style="color:#6b7280;font-size:12px;">Severity</span><br/>
                          <span style="color:${color};font-size:14px;font-weight:600;">${payload.severity}</span>
                        </td>
                      </tr>` : ""}
                      ${payload.escalationLevel ? `
                      <tr>
                        <td style="padding:8px 0 4px;">
                          <span style="color:#6b7280;font-size:12px;">Escalation Level</span><br/>
                          <span style="color:#111827;font-size:14px;">Level ${payload.escalationLevel}</span>
                        </td>
                      </tr>` : ""}
                    </table>
                  </td>
                </tr>
              </table>

              ${payload.actions && payload.actions.length > 0 ? `
              <table cellpadding="0" cellspacing="0" style="margin-bottom:16px;">
                <tr>
                  ${payload.actions.map(a => `
                  <td style="padding-right:12px;">
                    <table cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="background-color:${a.color || '#7C3AED'};border-radius:6px;padding:12px 24px;">
                          <a href="${a.url}" style="color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;">${a.label}</a>
                        </td>
                      </tr>
                    </table>
                  </td>`).join("")}
                </tr>
              </table>` : ""}

              ${projectUrl ? `
              <table cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
                <tr>
                  <td style="background-color:#7C3AED;border-radius:6px;padding:12px 24px;">
                    <a href="${projectUrl}" style="color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;">View Project Details →</a>
                  </td>
                </tr>
              </table>` : ""}

              <p style="margin:0;color:#9ca3af;font-size:12px;">This is an automated notification from the Al Naboodah PMO system.</p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8f9fc;padding:16px 32px;border-top:1px solid #e5e7eb;">
              <p style="margin:0;color:#9ca3af;font-size:11px;text-align:center;">Al Naboodah Group · Project Management Office</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

let emailConfigured: boolean | null = null;

async function isSendGridConfigured(): Promise<boolean> {
  if (emailConfigured !== null) return emailConfigured;
  try {
    await getCredentials();
    emailConfigured = true;
    console.log("[Email Service] SendGrid connected successfully");
  } catch {
    emailConfigured = false;
    console.log("[Email Service] SendGrid not configured — email notifications disabled");
  }
  return emailConfigured;
}

async function isEmailEnabled(): Promise<boolean> {
  if (!(await isSendGridConfigured())) return false;
  try {
    const [row] = await db.select().from(systemSettings).where(eq(systemSettings.key, "email_notifications_enabled"));
    if (row && row.value === "false") {
      return false;
    }
  } catch {}
  return true;
}

export async function sendNotificationEmail(payload: EmailPayload): Promise<boolean> {
  try {
    if (!(await isEmailEnabled())) return false;
    if (!payload.to) return false;

    const { client, fromEmail } = await getUncachableSendGridClient();
    const html = buildEmailHtml(payload);

    await client.send({
      to: payload.to,
      from: { email: fromEmail, name: "Al Naboodah PMO" },
      subject: `${getEmailIcon(payload.type)} ${payload.subject}`,
      html,
    });

    console.log(`[Email Service] Sent ${payload.type} email to ${payload.to}`);
    return true;
  } catch (err: any) {
    console.error(`[Email Service] Failed to send email to ${payload.to}:`, err?.message || err);
    return false;
  }
}

function getAppUrl(): string {
  return process.env.REPLIT_DEV_DOMAIN
    ? `https://${process.env.REPLIT_DEV_DOMAIN}`
    : process.env.REPL_SLUG
    ? `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co`
    : "";
}

export async function createApprovalToken(actionType: string, entityType: string, entityId: number, payload?: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await db.insert(emailApprovalTokens).values({ token, actionType, entityType, entityId, payload, expiresAt });
  return token;
}

export async function sendSlaAlertEmail(params: {
  recipientEmail: string;
  recipientName: string;
  projectName: string;
  projectId: number;
  stageName: string;
  alertType: "SLA Breach" | "SLA Warning" | "At Risk";
  severity: "Critical" | "High" | "Medium";
  percentConsumed: number;
  escalationLevel?: number;
  alertId?: number;
}): Promise<boolean> {
  const typeMap: Record<string, EmailType> = {
    "SLA Breach": "sla_breach",
    "SLA Warning": "sla_warning",
    "At Risk": "sla_at_risk",
  };

  const appUrl = getAppUrl();
  const actions: EmailAction[] = [];
  if (appUrl && params.alertId) {
    try {
      const ackToken = await createApprovalToken("acknowledge_alert", "alert", params.alertId);
      actions.push({ label: "✓ Acknowledge Alert", url: `${appUrl}/api/email-action/${ackToken}`, color: "#16A34A" });
      const resolveToken = await createApprovalToken("resolve_alert", "alert", params.alertId);
      actions.push({ label: "✓ Resolve Alert", url: `${appUrl}/api/email-action/${resolveToken}`, color: "#2563EB" });
    } catch {}
  }

  return sendNotificationEmail({
    to: params.recipientEmail,
    recipientName: params.recipientName,
    type: typeMap[params.alertType] || "general",
    subject: `${params.alertType}: ${params.projectName} — ${params.stageName}`,
    projectName: params.projectName,
    projectId: params.projectId,
    stageName: params.stageName,
    severity: params.severity,
    escalationLevel: params.escalationLevel,
    actions,
    details: `Stage "<strong>${params.stageName}</strong>" on project "<strong>${params.projectName}</strong>" has consumed <strong>${params.percentConsumed}%</strong> of its SLA working days. ${
      params.alertType === "SLA Breach"
        ? "Immediate action is required to address this breach."
        : params.alertType === "SLA Warning"
        ? "This stage requires urgent attention to prevent a breach."
        : "Please monitor this stage closely to keep it on track."
    }`,
  });
}

export async function sendStatusChangeEmail(params: {
  recipientEmail: string;
  recipientName: string;
  projectName: string;
  projectId: number;
  changeType: "status" | "rag";
  oldValue: string;
  newValue: string;
}): Promise<boolean> {
  const isRag = params.changeType === "rag";
  return sendNotificationEmail({
    to: params.recipientEmail,
    recipientName: params.recipientName,
    type: isRag ? "rag_alert" : "status_change",
    subject: isRag
      ? `RAG Alert: ${params.projectName} changed to ${params.newValue}`
      : `Status Update: ${params.projectName} — ${params.newValue}`,
    projectName: params.projectName,
    projectId: params.projectId,
    severity: isRag && params.newValue === "Red" ? "Critical" : isRag && params.newValue === "Amber" ? "High" : "Medium",
    details: isRag
      ? `The RAG status of project "<strong>${params.projectName}</strong>" has changed from <strong>${params.oldValue}</strong> to <strong>${params.newValue}</strong>. Please review the project and take appropriate action.`
      : `The status of project "<strong>${params.projectName}</strong>" has changed from <strong>${params.oldValue}</strong> to <strong>${params.newValue}</strong>.`,
  });
}

export async function sendTaskAssignmentEmail(params: {
  recipientEmail: string;
  recipientName: string;
  projectName: string;
  projectId: number;
  taskName: string;
  stageName: string;
  taskId?: number;
  externalToken?: string;
}): Promise<boolean> {
  const appUrl = getAppUrl();

  let extraDetails = "";
  if (params.externalToken && appUrl) {
    const taskUrl = `${appUrl}/external/task/${params.externalToken}`;
    extraDetails = `<br/><br/>You can view and update the status of this task using the link below — no login required:<br/><a href="${taskUrl}" style="color:#7C3AED;font-weight:600;">Update Task Status →</a>`;
  }

  const actions: EmailAction[] = [];
  if (appUrl && params.taskId) {
    try {
      const startToken = await createApprovalToken("start_task", "subtask", params.taskId);
      actions.push({ label: "▶ Start Task", url: `${appUrl}/api/email-action/${startToken}`, color: "#2563EB" });
      const completeToken = await createApprovalToken("complete_task", "subtask", params.taskId);
      actions.push({ label: "✓ Complete Task", url: `${appUrl}/api/email-action/${completeToken}`, color: "#16A34A" });
    } catch {}
  }

  return sendNotificationEmail({
    to: params.recipientEmail,
    recipientName: params.recipientName,
    type: "task_assignment",
    subject: `New Task Assigned: ${params.taskName}`,
    projectName: params.projectName,
    projectId: params.projectId,
    stageName: params.stageName,
    actions,
    details: `You have been assigned a new task "<strong>${params.taskName}</strong>" in stage "<strong>${params.stageName}</strong>" on project "<strong>${params.projectName}</strong>". Please review and begin work on this task.${extraDetails}`,
  });
}
