import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, timestamp, boolean, serial } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export * from "./models/auth";
export * from "./models/chat";

export const userRoles = pgTable("user_roles", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  role: text("role").notNull().default("viewer"),
  assignedBy: varchar("assigned_by"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const activityLogs = pgTable("activity_logs", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  userName: text("user_name"),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id"),
  details: text("details"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const comments = pgTable("comments", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  stageId: integer("stage_id").references(() => stages.id, { onDelete: "cascade" }),
  userId: varchar("user_id").notNull(),
  userName: text("user_name"),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  projectId: varchar("project_id", { length: 50 }).notNull().unique(),
  name: text("name").notNull(),
  businessUnit: text("business_unit").notNull(),
  projectType: text("project_type").notNull(),
  priority: text("priority").notNull().default("Medium"),
  sponsor: text("sponsor").notNull(),
  pmoOwner: text("pmo_owner").notNull(),
  location: text("location"),
  targetGoLiveDate: timestamp("target_go_live_date"),
  plannedStartDate: timestamp("planned_start_date").notNull(),
  plannedEndDate: timestamp("planned_end_date").notNull(),
  actualStartDate: timestamp("actual_start_date"),
  actualEndDate: timestamp("actual_end_date"),
  approvedBudget: decimal("approved_budget", { precision: 15, scale: 2 }).notNull(),
  actualCost: decimal("actual_cost", { precision: 15, scale: 2 }).default("0"),
  percentComplete: integer("percent_complete").default(0),
  status: text("status").notNull().default("Pending"),
  ragStatus: text("rag_status").notNull().default("Green"),
  description: text("description"),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const stakeholders = pgTable("stakeholders", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  type: text("type").notNull(),
  email: text("email"),
  phone: text("phone"),
  department: text("department"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const projectStakeholders = pgTable("project_stakeholders", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  stakeholderId: integer("stakeholder_id").notNull().references(() => stakeholders.id, { onDelete: "cascade" }),
  responsibility: text("responsibility").notNull(),
  slaWorkingDays: integer("sla_working_days"),
  escalationLevel: integer("escalation_level").default(1),
  createdAt: timestamp("created_at").defaultNow(),
});

export const stages = pgTable("stages", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  sequence: integer("sequence").notNull(),
  ownerId: integer("owner_id").references(() => stakeholders.id),
  slaWorkingDays: integer("sla_working_days").notNull(),
  plannedStartDate: timestamp("planned_start_date"),
  plannedEndDate: timestamp("planned_end_date"),
  actualStartDate: timestamp("actual_start_date"),
  actualEndDate: timestamp("actual_end_date"),
  status: text("status").notNull().default("Pending"),
  percentComplete: integer("percent_complete").default(0),
  delayDays: integer("delay_days").default(0),
  delayReason: text("delay_reason"),
  responsibleParty: text("responsible_party"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const alerts = pgTable("alerts", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  stageId: integer("stage_id").references(() => stages.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  severity: text("severity").notNull(),
  message: text("message").notNull(),
  isResolved: boolean("is_resolved").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  resolvedAt: timestamp("resolved_at"),
});

export const financialImpacts = pgTable("financial_impacts", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  stageId: integer("stage_id").references(() => stages.id, { onDelete: "cascade" }),
  impactType: text("impact_type").notNull(),
  costPerDay: decimal("cost_per_day", { precision: 15, scale: 2 }),
  totalCost: decimal("total_cost", { precision: 15, scale: 2 }).notNull(),
  delayDays: integer("delay_days"),
  description: text("description"),
  isRecoverable: boolean("is_recoverable").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const subTasks = pgTable("sub_tasks", {
  id: serial("id").primaryKey(),
  stageId: integer("stage_id").notNull().references(() => stages.id, { onDelete: "cascade" }),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status").notNull().default("Pending"),
  assignee: text("assignee"),
  assigneeEmail: text("assignee_email"),
  externalToken: text("external_token"),
  estimatedCost: decimal("estimated_cost", { precision: 15, scale: 2 }),
  actualCost: decimal("actual_cost", { precision: 15, scale: 2 }),
  slaWorkingDays: integer("sla_working_days"),
  slaStatus: text("sla_status").default("N/A"),
  percentComplete: integer("percent_complete").default(0),
  plannedStartDate: timestamp("planned_start_date"),
  plannedEndDate: timestamp("planned_end_date"),
  actualStartDate: timestamp("actual_start_date"),
  actualEndDate: timestamp("actual_end_date"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const projectRisks = pgTable("project_risks", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  riskType: text("risk_type").notNull(),
  description: text("description").notNull(),
  costPerDay: decimal("cost_per_day", { precision: 15, scale: 2 }),
  estimatedTotalCost: decimal("estimated_total_cost", { precision: 15, scale: 2 }),
  likelihood: text("likelihood").notNull().default("Medium"),
  impact: text("impact").notNull().default("Medium"),
  status: text("status").notNull().default("Open"),
  mitigationPlan: text("mitigation_plan"),
  triggeredDays: integer("triggered_days").default(0),
  triggeredCost: decimal("triggered_cost", { precision: 15, scale: 2 }).default("0"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const contractorPenalties = pgTable("contractor_penalties", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  contractorName: text("contractor_name").notNull(),
  contractValue: decimal("contract_value", { precision: 15, scale: 2 }).notNull(),
  penaltyRuleType: text("penalty_rule_type").notNull().default("per_day"),
  penaltyRate: decimal("penalty_rate", { precision: 10, scale: 4 }).notNull(),
  penaltyCap: decimal("penalty_cap", { precision: 15, scale: 2 }),
  gracePeriodDays: integer("grace_period_days").default(0),
  accruedPenalty: decimal("accrued_penalty", { precision: 15, scale: 2 }).default("0"),
  certifiedPenalty: decimal("certified_penalty", { precision: 15, scale: 2 }).default("0"),
  recoveredPenalty: decimal("recovered_penalty", { precision: 15, scale: 2 }).default("0"),
  waivedPenalty: decimal("waived_penalty", { precision: 15, scale: 2 }).default("0"),
  waiverReason: text("waiver_reason"),
  waiverApprovedBy: text("waiver_approved_by"),
  status: text("status").notNull().default("Active"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  type: text("type").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  link: text("link"),
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const projectTemplates = pgTable("project_templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  projectType: text("project_type").notNull(),
  description: text("description"),
  stagesJson: text("stages_json").notNull(),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const projectCosts = pgTable("project_costs", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  category: text("category").notNull(),
  description: text("description").notNull(),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  vendor: text("vendor"),
  invoiceRef: text("invoice_ref"),
  costDate: timestamp("cost_date").defaultNow(),
  addedBy: varchar("added_by"),
  addedByName: text("added_by_name"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const projectAttachments = pgTable("project_attachments", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  stageId: integer("stage_id").references(() => stages.id, { onDelete: "cascade" }),
  subTaskId: integer("sub_task_id").references(() => subTasks.id, { onDelete: "cascade" }),
  fileName: text("file_name").notNull(),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type"),
  fileSize: integer("file_size"),
  uploadedBy: varchar("uploaded_by"),
  uploadedByName: text("uploaded_by_name"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const changeRequests = pgTable("change_requests", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  requestedBy: varchar("requested_by").notNull(),
  requestedByName: text("requested_by_name"),
  title: text("title").notNull(),
  description: text("description").notNull(),
  changeType: text("change_type").notNull(),
  status: text("status").notNull().default("Submitted"),
  priority: text("priority").notNull().default("Medium"),
  impactOnCost: decimal("impact_on_cost", { precision: 15, scale: 2 }),
  impactOnScheduleDays: integer("impact_on_schedule_days"),
  justification: text("justification"),
  approverNotes: text("approver_notes"),
  approvedBy: varchar("approved_by"),
  approvedByName: text("approved_by_name"),
  approvedAt: timestamp("approved_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const dashboardWidgets = pgTable("dashboard_widgets", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  widgetType: text("widget_type").notNull(),
  position: integer("position").notNull(),
  visible: boolean("visible").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const costForecasts = pgTable("cost_forecasts", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  stageId: integer("stage_id").references(() => stages.id, { onDelete: "cascade" }),
  subTaskId: integer("sub_task_id").references(() => subTasks.id, { onDelete: "cascade" }),
  costType: text("cost_type").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  estimatedAmount: decimal("estimated_amount", { precision: 15, scale: 2 }).notNull(),
  triggerDate: timestamp("trigger_date"),
  urgency: text("urgency").notNull().default("Medium"),
  status: text("status").notNull().default("Pending"),
  approvedBy: varchar("approved_by"),
  approvedByName: text("approved_by_name"),
  approvedAt: timestamp("approved_at"),
  dismissedReason: text("dismissed_reason"),
  financialImpactId: integer("financial_impact_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const systemSettings = pgTable("system_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
  updatedBy: varchar("updated_by"),
});

export const emailApprovalTokens = pgTable("email_approval_tokens", {
  id: serial("id").primaryKey(),
  token: text("token").notNull().unique(),
  actionType: text("action_type").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id").notNull(),
  payload: text("payload"),
  used: boolean("used").default(false),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const projectsRelations = relations(projects, ({ many }) => ({
  stakeholders: many(projectStakeholders),
  stages: many(stages),
  alerts: many(alerts),
  financialImpacts: many(financialImpacts),
  comments: many(comments),
  risks: many(projectRisks),
  subTasks: many(subTasks),
  contractorPenalties: many(contractorPenalties),
  changeRequests: many(changeRequests),
}));

export const changeRequestsRelations = relations(changeRequests, ({ one }) => ({
  project: one(projects, { fields: [changeRequests.projectId], references: [projects.id] }),
}));

export const stakeholdersRelations = relations(stakeholders, ({ many }) => ({
  projects: many(projectStakeholders),
  stages: many(stages),
}));

export const projectStakeholdersRelations = relations(projectStakeholders, ({ one }) => ({
  project: one(projects, { fields: [projectStakeholders.projectId], references: [projects.id] }),
  stakeholder: one(stakeholders, { fields: [projectStakeholders.stakeholderId], references: [stakeholders.id] }),
}));

export const stagesRelations = relations(stages, ({ one, many }) => ({
  project: one(projects, { fields: [stages.projectId], references: [projects.id] }),
  owner: one(stakeholders, { fields: [stages.ownerId], references: [stakeholders.id] }),
  alerts: many(alerts),
  financialImpacts: many(financialImpacts),
  comments: many(comments),
  subTasks: many(subTasks),
}));

export const subTasksRelations = relations(subTasks, ({ one }) => ({
  stage: one(stages, { fields: [subTasks.stageId], references: [stages.id] }),
  project: one(projects, { fields: [subTasks.projectId], references: [projects.id] }),
}));

export const projectRisksRelations = relations(projectRisks, ({ one }) => ({
  project: one(projects, { fields: [projectRisks.projectId], references: [projects.id] }),
}));

export const contractorPenaltiesRelations = relations(contractorPenalties, ({ one }) => ({
  project: one(projects, { fields: [contractorPenalties.projectId], references: [projects.id] }),
}));

export const alertsRelations = relations(alerts, ({ one }) => ({
  project: one(projects, { fields: [alerts.projectId], references: [projects.id] }),
  stage: one(stages, { fields: [alerts.stageId], references: [stages.id] }),
}));

export const financialImpactsRelations = relations(financialImpacts, ({ one }) => ({
  project: one(projects, { fields: [financialImpacts.projectId], references: [projects.id] }),
  stage: one(stages, { fields: [financialImpacts.stageId], references: [stages.id] }),
}));

export const commentsRelations = relations(comments, ({ one }) => ({
  project: one(projects, { fields: [comments.projectId], references: [projects.id] }),
  stage: one(stages, { fields: [comments.stageId], references: [stages.id] }),
}));

export const insertProjectSchema = createInsertSchema(projects).omit({ id: true, createdAt: true, updatedAt: true, createdBy: true });
export const insertStakeholderSchema = createInsertSchema(stakeholders).omit({ id: true, createdAt: true });
export const insertProjectStakeholderSchema = createInsertSchema(projectStakeholders).omit({ id: true, createdAt: true });
export const insertStageSchema = createInsertSchema(stages).omit({ id: true, createdAt: true, updatedAt: true });
export const insertAlertSchema = createInsertSchema(alerts).omit({ id: true, createdAt: true });
export const insertFinancialImpactSchema = createInsertSchema(financialImpacts).omit({ id: true, createdAt: true });
export const insertCommentSchema = createInsertSchema(comments).omit({ id: true, createdAt: true, userId: true, userName: true });
export const insertSubTaskSchema = createInsertSchema(subTasks).omit({ id: true, createdAt: true, updatedAt: true });
export const insertProjectRiskSchema = createInsertSchema(projectRisks).omit({ id: true, createdAt: true, updatedAt: true, triggeredDays: true, triggeredCost: true });
export const insertContractorPenaltySchema = createInsertSchema(contractorPenalties).omit({ id: true, createdAt: true, updatedAt: true, accruedPenalty: true, certifiedPenalty: true, recoveredPenalty: true, waivedPenalty: true, waiverReason: true, waiverApprovedBy: true });
export const insertNotificationSchema = createInsertSchema(notifications).omit({ id: true, createdAt: true, isRead: true });
export const insertProjectTemplateSchema = createInsertSchema(projectTemplates).omit({ id: true, createdAt: true });
export const insertChangeRequestSchema = createInsertSchema(changeRequests).omit({ id: true, createdAt: true, updatedAt: true, approvedBy: true, approvedByName: true, approvedAt: true, approverNotes: true });
export const insertCostForecastSchema = createInsertSchema(costForecasts).omit({ id: true, createdAt: true, approvedBy: true, approvedByName: true, approvedAt: true, financialImpactId: true, dismissedReason: true });

export type Project = typeof projects.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type CreateProjectRequest = InsertProject;
export type UpdateProjectRequest = Partial<InsertProject>;

export type Stakeholder = typeof stakeholders.$inferSelect;
export type InsertStakeholder = z.infer<typeof insertStakeholderSchema>;
export type CreateStakeholderRequest = InsertStakeholder;
export type UpdateStakeholderRequest = Partial<InsertStakeholder>;

export type ProjectStakeholder = typeof projectStakeholders.$inferSelect;
export type InsertProjectStakeholder = z.infer<typeof insertProjectStakeholderSchema>;
export type CreateProjectStakeholderRequest = InsertProjectStakeholder;

export type Stage = typeof stages.$inferSelect;
export type InsertStage = z.infer<typeof insertStageSchema>;
export type CreateStageRequest = InsertStage;
export type UpdateStageRequest = Partial<InsertStage>;

export type Alert = typeof alerts.$inferSelect;
export type InsertAlert = z.infer<typeof insertAlertSchema>;
export type CreateAlertRequest = InsertAlert;

export type FinancialImpact = typeof financialImpacts.$inferSelect;
export type InsertFinancialImpact = z.infer<typeof insertFinancialImpactSchema>;
export type CreateFinancialImpactRequest = InsertFinancialImpact;

export type Comment = typeof comments.$inferSelect;
export type InsertComment = z.infer<typeof insertCommentSchema>;

export type SubTask = typeof subTasks.$inferSelect;
export type InsertSubTask = z.infer<typeof insertSubTaskSchema>;
export type CreateSubTaskRequest = InsertSubTask;
export type UpdateSubTaskRequest = Partial<InsertSubTask>;

export type ProjectRisk = typeof projectRisks.$inferSelect;
export type InsertProjectRisk = z.infer<typeof insertProjectRiskSchema>;
export type CreateProjectRiskRequest = InsertProjectRisk;
export type UpdateProjectRiskRequest = Partial<InsertProjectRisk>;

export type ContractorPenalty = typeof contractorPenalties.$inferSelect;
export type InsertContractorPenalty = z.infer<typeof insertContractorPenaltySchema>;

export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;

export type ProjectTemplate = typeof projectTemplates.$inferSelect;
export type InsertProjectTemplate = z.infer<typeof insertProjectTemplateSchema>;

export type ProjectCost = typeof projectCosts.$inferSelect;

export type ProjectAttachment = typeof projectAttachments.$inferSelect;

export type UserRole = typeof userRoles.$inferSelect;
export type ActivityLog = typeof activityLogs.$inferSelect;

export type ChangeRequest = typeof changeRequests.$inferSelect;
export type InsertChangeRequest = z.infer<typeof insertChangeRequestSchema>;

export type DashboardWidget = typeof dashboardWidgets.$inferSelect;

export type CostForecast = typeof costForecasts.$inferSelect;
export type InsertCostForecast = z.infer<typeof insertCostForecastSchema>;

export type SystemSetting = typeof systemSettings.$inferSelect;
export type EmailApprovalToken = typeof emailApprovalTokens.$inferSelect;

export interface StageWithDetails extends Stage {
  owner?: Stakeholder;
  subTasks?: SubTask[];
}

export interface ProjectWithDetails extends Project {
  stakeholders?: (ProjectStakeholder & { stakeholder: Stakeholder })[];
  stages?: StageWithDetails[];
  alerts?: Alert[];
  financialImpacts?: FinancialImpact[];
  comments?: Comment[];
  risks?: ProjectRisk[];
  contractorPenalties?: ContractorPenalty[];
}

export interface DashboardStats {
  totalProjects: number;
  activeProjects: number;
  delayedProjects: number;
  totalDelayDays: number;
  totalFinancialImpact: string;
  totalPenaltiesAccrued: string;
  totalPenaltiesRecovered: string;
  redProjects: number;
  amberProjects: number;
  greenProjects: number;
  unresolvedAlerts: number;
}

export type AppRole = string;

export const DEFAULT_ROLES = ["admin", "pmo_manager", "project_manager", "viewer"] as const;

export const rolePermissions = pgTable("role_permissions", {
  id: serial("id").primaryKey(),
  role: text("role").notNull(),
  permission: text("permission").notNull(),
  allowed: boolean("allowed").notNull().default(false),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertRolePermissionSchema = createInsertSchema(rolePermissions).omit({ id: true, updatedAt: true });
export type InsertRolePermission = z.infer<typeof insertRolePermissionSchema>;
export type RolePermission = typeof rolePermissions.$inferSelect;

export const customRoles = pgTable("custom_roles", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  displayName: text("display_name").notNull(),
  description: text("description"),
  isSystem: boolean("is_system").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCustomRoleSchema = createInsertSchema(customRoles).omit({ id: true, createdAt: true });
export type InsertCustomRole = z.infer<typeof insertCustomRoleSchema>;
export type CustomRole = typeof customRoles.$inferSelect;

export const ALL_PERMISSIONS = [
  "projects.view", "projects.create", "projects.edit", "projects.delete",
  "stages.view", "stages.create", "stages.edit", "stages.delete", "stages.delay_attribution",
  "stakeholders.view", "stakeholders.create", "stakeholders.edit", "stakeholders.delete", "stakeholders.assign",
  "financials.view", "financials.create",
  "alerts.view", "alerts.resolve",
  "comments.view", "comments.create", "comments.delete_any",
  "risks.view", "risks.create", "risks.edit", "risks.delete",
  "penalties.view", "penalties.create", "penalties.edit",
  "change_requests.view", "change_requests.create", "change_requests.approve",
  "admin.view", "admin.users", "admin.roles", "admin.activity_logs",
] as const;

export type PermissionKey = typeof ALL_PERMISSIONS[number];

export const DEFAULT_ROLE_PERMISSIONS: Record<string, PermissionKey[]> = {
  admin: [...ALL_PERMISSIONS],
  pmo_manager: [
    "projects.view", "projects.create", "projects.edit",
    "stages.view", "stages.create", "stages.edit", "stages.delete", "stages.delay_attribution",
    "stakeholders.view", "stakeholders.create", "stakeholders.edit", "stakeholders.assign",
    "financials.view", "financials.create",
    "alerts.view", "alerts.resolve",
    "comments.view", "comments.create",
    "risks.view", "risks.create", "risks.edit", "risks.delete",
    "penalties.view", "penalties.create", "penalties.edit",
    "change_requests.view", "change_requests.create", "change_requests.approve",
    "admin.view", "admin.activity_logs",
  ],
  project_manager: [
    "projects.view", "projects.create", "projects.edit",
    "stages.view", "stages.create", "stages.edit", "stages.delete", "stages.delay_attribution",
    "stakeholders.view", "stakeholders.create", "stakeholders.edit", "stakeholders.assign",
    "financials.view", "financials.create",
    "alerts.view", "alerts.resolve",
    "comments.view", "comments.create",
    "risks.view", "risks.create", "risks.edit", "risks.delete",
    "penalties.view", "penalties.create", "penalties.edit",
    "change_requests.view", "change_requests.create",
  ],
  viewer: [
    "projects.view", "stages.view", "stakeholders.view",
    "financials.view", "alerts.view", "comments.view", "comments.create",
    "risks.view", "penalties.view", "change_requests.view",
  ],
};

export interface UserWithRole {
  id: string;
  username: string | null;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  role: AppRole;
  createdAt: Date | null;
}
