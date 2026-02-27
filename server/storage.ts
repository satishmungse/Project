import { db } from "./db";
import {
  projects,
  stakeholders,
  projectStakeholders,
  stages,
  alerts,
  financialImpacts,
  userRoles,
  activityLogs,
  comments,
  subTasks,
  projectRisks,
  contractorPenalties,
  notifications,
  projectTemplates,
  systemSettings,
  emailApprovalTokens,
  type Project,
  type CreateProjectRequest,
  type UpdateProjectRequest,
  type Stakeholder,
  type CreateStakeholderRequest,
  type UpdateStakeholderRequest,
  type ProjectStakeholder,
  type CreateProjectStakeholderRequest,
  type Stage,
  type CreateStageRequest,
  type UpdateStageRequest,
  type Alert,
  type CreateAlertRequest,
  type FinancialImpact,
  type CreateFinancialImpactRequest,
  type SubTask,
  type CreateSubTaskRequest,
  type UpdateSubTaskRequest,
  type ProjectRisk,
  type CreateProjectRiskRequest,
  type UpdateProjectRiskRequest,
  type ContractorPenalty,
  type InsertContractorPenalty,
  type Notification,
  type InsertNotification,
  type ProjectTemplate,
  type InsertProjectTemplate,
  type ProjectWithDetails,
  type DashboardStats,
  type UserRole,
  type ActivityLog,
  type Comment,
  type AppRole,
  type UserWithRole,
  changeRequests,
  dashboardWidgets,
  rolePermissions,
  customRoles,
  type RolePermission,
  type CustomRole,
  DEFAULT_ROLE_PERMISSIONS,
  type PermissionKey,
  type ChangeRequest,
  type InsertChangeRequest,
  type DashboardWidget,
  costForecasts,
  type CostForecast,
  type InsertCostForecast,
} from "@shared/schema";
import { users } from "@shared/models/auth";
import { eq, desc, sql, and } from "drizzle-orm";

export interface IStorage {
  getDashboardStats(): Promise<DashboardStats>;
  
  getProjects(): Promise<ProjectWithDetails[]>;
  getProject(id: number): Promise<ProjectWithDetails | undefined>;
  createProject(project: CreateProjectRequest): Promise<Project>;
  updateProject(id: number, updates: UpdateProjectRequest): Promise<Project>;
  deleteProject(id: number): Promise<void>;
  
  getStakeholders(): Promise<Stakeholder[]>;
  getStakeholder(id: number): Promise<Stakeholder | undefined>;
  createStakeholder(stakeholder: CreateStakeholderRequest): Promise<Stakeholder>;
  updateStakeholder(id: number, updates: UpdateStakeholderRequest): Promise<Stakeholder>;
  deleteStakeholder(id: number): Promise<void>;
  
  getProjectStakeholders(projectId: number): Promise<(ProjectStakeholder & { stakeholder: Stakeholder })[]>;
  addProjectStakeholder(projectId: number, data: Omit<CreateProjectStakeholderRequest, 'projectId'>): Promise<ProjectStakeholder>;
  removeProjectStakeholder(projectId: number, stakeholderId: number): Promise<void>;
  
  getProjectStages(projectId: number): Promise<(Stage & { owner?: Stakeholder })[]>;
  createStage(projectId: number, stage: Omit<CreateStageRequest, 'projectId'>): Promise<Stage>;
  updateStage(id: number, updates: UpdateStageRequest): Promise<Stage>;
  deleteStage(id: number): Promise<void>;
  
  getAlerts(): Promise<Alert[]>;
  getProjectAlerts(projectId: number): Promise<Alert[]>;
  createAlert(alert: CreateAlertRequest): Promise<Alert>;
  resolveAlert(id: number): Promise<Alert>;
  
  getProjectFinancialImpacts(projectId: number): Promise<FinancialImpact[]>;
  createFinancialImpact(projectId: number, impact: Omit<CreateFinancialImpactRequest, 'projectId'>): Promise<FinancialImpact>;

  getUserRole(userId: string): Promise<AppRole>;
  setUserRole(userId: string, role: AppRole, assignedBy?: string): Promise<UserRole>;
  getAllUsersWithRoles(): Promise<UserWithRole[]>;
  createManualUser(data: { username: string; password: string; firstName: string; lastName: string; email: string; role: AppRole }, assignedBy?: string): Promise<UserWithRole>;

  createActivityLog(log: { userId: string; userName?: string; action: string; entityType: string; entityId?: number; details?: string }): Promise<ActivityLog>;
  getActivityLogs(filters?: { userId?: string; action?: string; entityType?: string }): Promise<ActivityLog[]>;

  getProjectComments(projectId: number): Promise<Comment[]>;
  createComment(data: { projectId: number; stageId?: number; userId: string; userName?: string; content: string }): Promise<Comment>;
  deleteComment(id: number): Promise<void>;

  getStageSubTasks(stageId: number): Promise<SubTask[]>;
  createSubTask(data: CreateSubTaskRequest): Promise<SubTask>;
  updateSubTask(id: number, updates: UpdateSubTaskRequest): Promise<SubTask>;
  deleteSubTask(id: number): Promise<void>;

  getProjectRisks(projectId: number): Promise<ProjectRisk[]>;
  createProjectRisk(data: CreateProjectRiskRequest): Promise<ProjectRisk>;
  updateProjectRisk(id: number, updates: UpdateProjectRiskRequest): Promise<ProjectRisk>;
  deleteProjectRisk(id: number): Promise<void>;

  getContractorPenalties(projectId: number): Promise<ContractorPenalty[]>;
  createContractorPenalty(data: InsertContractorPenalty): Promise<ContractorPenalty>;
  updateContractorPenalty(id: number, updates: Partial<ContractorPenalty>): Promise<ContractorPenalty>;
  deleteContractorPenalty(id: number): Promise<void>;

  getNotifications(userId: string): Promise<Notification[]>;
  createNotification(data: InsertNotification): Promise<Notification>;
  markNotificationRead(id: number): Promise<void>;
  markAllNotificationsRead(userId: string): Promise<void>;

  getProjectTemplates(): Promise<ProjectTemplate[]>;
  createProjectTemplate(data: InsertProjectTemplate): Promise<ProjectTemplate>;
  deleteProjectTemplate(id: number): Promise<void>;

  getSystemSetting(key: string): Promise<string | null>;
  setSystemSetting(key: string, value: string, updatedBy?: string): Promise<void>;
  getAllSystemSettings(): Promise<Record<string, string>>;

  getProjectChangeRequests(projectId: number): Promise<ChangeRequest[]>;
  createChangeRequest(data: InsertChangeRequest): Promise<ChangeRequest>;
  updateChangeRequest(id: number, updates: Partial<ChangeRequest>): Promise<ChangeRequest>;
  deleteChangeRequest(id: number): Promise<void>;

  getUserDashboardWidgets(userId: string): Promise<DashboardWidget[]>;
  saveUserDashboardWidgets(userId: string, widgets: { widgetType: string; position: number; visible: boolean }[]): Promise<DashboardWidget[]>;

  getProjectCostForecasts(projectId: number): Promise<CostForecast[]>;
  createCostForecast(data: InsertCostForecast): Promise<CostForecast>;
  updateCostForecast(id: number, updates: Partial<CostForecast>): Promise<CostForecast>;

  getAllRoles(): Promise<CustomRole[]>;
  createRole(data: { name: string; displayName: string; description?: string }): Promise<CustomRole>;
  updateRole(id: number, data: { displayName?: string; description?: string }): Promise<CustomRole>;
  deleteRole(id: number): Promise<void>;
  getRolePermissions(role: string): Promise<RolePermission[]>;
  getAllRolePermissions(): Promise<RolePermission[]>;
  setRolePermissions(role: string, permissions: { permission: string; allowed: boolean }[]): Promise<RolePermission[]>;
  hasPermission(userId: string, permission: PermissionKey): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  async getDashboardStats(): Promise<DashboardStats> {
    const allProjects = await db.select().from(projects);
    const allAlerts = await db.select().from(alerts).where(eq(alerts.isResolved, false));
    const allImpacts = await db.select().from(financialImpacts);
    
    const totalFinancialImpact = allImpacts.reduce((sum, impact) => 
      sum + parseFloat(impact.totalCost || "0"), 0
    );

    const activeProjects = allProjects.filter(p => 
      p.status === "In Progress" || p.status === "Active"
    );
    
    const delayedProjects = allProjects.filter(p => p.ragStatus === "Red" || p.ragStatus === "Amber");
    
    const allStages = await db.select().from(stages);
    const totalDelayDays = allStages.reduce((sum, stage) => sum + (stage.delayDays || 0), 0);

    const allPenalties = await db.select().from(contractorPenalties);
    const totalPenaltiesAccrued = allPenalties.reduce((sum, p) => sum + parseFloat(p.accruedPenalty || "0"), 0);
    const totalPenaltiesRecovered = allPenalties.reduce((sum, p) => sum + parseFloat(p.recoveredPenalty || "0"), 0);

    return {
      totalProjects: allProjects.length,
      activeProjects: activeProjects.length,
      delayedProjects: delayedProjects.length,
      totalDelayDays,
      totalFinancialImpact: totalFinancialImpact.toFixed(2),
      totalPenaltiesAccrued: totalPenaltiesAccrued.toFixed(2),
      totalPenaltiesRecovered: totalPenaltiesRecovered.toFixed(2),
      redProjects: allProjects.filter(p => p.ragStatus === "Red").length,
      amberProjects: allProjects.filter(p => p.ragStatus === "Amber").length,
      greenProjects: allProjects.filter(p => p.ragStatus === "Green").length,
      unresolvedAlerts: allAlerts.length,
    };
  }

  async getProjects(): Promise<ProjectWithDetails[]> {
    const allProjects = await db.select().from(projects).orderBy(desc(projects.createdAt));
    
    const projectsWithDetails = await Promise.all(
      allProjects.map(async (project) => {
        const projectStakeholdersList = await db
          .select()
          .from(projectStakeholders)
          .leftJoin(stakeholders, eq(projectStakeholders.stakeholderId, stakeholders.id))
          .where(eq(projectStakeholders.projectId, project.id));

        const stagesList = await db
          .select()
          .from(stages)
          .leftJoin(stakeholders, eq(stages.ownerId, stakeholders.id))
          .where(eq(stages.projectId, project.id))
          .orderBy(stages.sequence);

        const alertsList = await db.select().from(alerts).where(eq(alerts.projectId, project.id));
        const impactsList = await db.select().from(financialImpacts).where(eq(financialImpacts.projectId, project.id));
        const subTasksList = await db.select().from(subTasks).where(eq(subTasks.projectId, project.id));
        const risksList = await db.select().from(projectRisks).where(eq(projectRisks.projectId, project.id));
        const penaltiesList = await db.select().from(contractorPenalties).where(eq(contractorPenalties.projectId, project.id));

        const subTasksByStage = new Map<number, SubTask[]>();
        subTasksList.forEach(st => {
          const list = subTasksByStage.get(st.stageId) || [];
          list.push(st);
          subTasksByStage.set(st.stageId, list);
        });

        return {
          ...project,
          stakeholders: projectStakeholdersList.map(ps => ({
            ...ps.project_stakeholders,
            stakeholder: ps.stakeholders!,
          })),
          stages: stagesList.map(s => ({
            ...s.stages,
            owner: s.stakeholders || undefined,
            subTasks: subTasksByStage.get(s.stages.id) || [],
          })),
          alerts: alertsList,
          financialImpacts: impactsList,
          risks: risksList,
          contractorPenalties: penaltiesList,
        };
      })
    );

    return projectsWithDetails;
  }

  async getProject(id: number): Promise<ProjectWithDetails | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    if (!project) return undefined;

    const projectStakeholdersList = await db
      .select()
      .from(projectStakeholders)
      .leftJoin(stakeholders, eq(projectStakeholders.stakeholderId, stakeholders.id))
      .where(eq(projectStakeholders.projectId, id));

    const stagesList = await db
      .select()
      .from(stages)
      .leftJoin(stakeholders, eq(stages.ownerId, stakeholders.id))
      .where(eq(stages.projectId, id))
      .orderBy(stages.sequence);

    const alertsList = await db.select().from(alerts).where(eq(alerts.projectId, id));
    const impactsList = await db.select().from(financialImpacts).where(eq(financialImpacts.projectId, id));
    const subTasksList = await db.select().from(subTasks).where(eq(subTasks.projectId, id));
    const risksList = await db.select().from(projectRisks).where(eq(projectRisks.projectId, id));
    const penaltiesList = await db.select().from(contractorPenalties).where(eq(contractorPenalties.projectId, id));

    const subTasksByStage = new Map<number, SubTask[]>();
    subTasksList.forEach(st => {
      const list = subTasksByStage.get(st.stageId) || [];
      list.push(st);
      subTasksByStage.set(st.stageId, list);
    });

    return {
      ...project,
      stakeholders: projectStakeholdersList.map(ps => ({
        ...ps.project_stakeholders,
        stakeholder: ps.stakeholders!,
      })),
      stages: stagesList.map(s => ({
        ...s.stages,
        owner: s.stakeholders || undefined,
        subTasks: subTasksByStage.get(s.stages.id) || [],
      })),
      alerts: alertsList,
      financialImpacts: impactsList,
      risks: risksList,
      contractorPenalties: penaltiesList,
    };
  }

  async createProject(project: CreateProjectRequest): Promise<Project> {
    const [newProject] = await db.insert(projects).values(project).returning();
    return newProject;
  }

  async updateProject(id: number, updates: UpdateProjectRequest): Promise<Project> {
    const [updated] = await db
      .update(projects)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return updated;
  }

  async deleteProject(id: number): Promise<void> {
    await db.delete(projects).where(eq(projects.id, id));
  }

  async getStakeholders(): Promise<Stakeholder[]> {
    return await db.select().from(stakeholders).orderBy(stakeholders.name);
  }

  async getStakeholder(id: number): Promise<Stakeholder | undefined> {
    const [stakeholder] = await db.select().from(stakeholders).where(eq(stakeholders.id, id));
    return stakeholder;
  }

  async createStakeholder(stakeholder: CreateStakeholderRequest): Promise<Stakeholder> {
    const [newStakeholder] = await db.insert(stakeholders).values(stakeholder).returning();
    return newStakeholder;
  }

  async updateStakeholder(id: number, updates: UpdateStakeholderRequest): Promise<Stakeholder> {
    const [updated] = await db
      .update(stakeholders)
      .set(updates)
      .where(eq(stakeholders.id, id))
      .returning();
    return updated;
  }

  async deleteStakeholder(id: number): Promise<void> {
    await db.delete(stakeholders).where(eq(stakeholders.id, id));
  }

  async getProjectStakeholders(projectId: number): Promise<(ProjectStakeholder & { stakeholder: Stakeholder })[]> {
    const results = await db
      .select()
      .from(projectStakeholders)
      .leftJoin(stakeholders, eq(projectStakeholders.stakeholderId, stakeholders.id))
      .where(eq(projectStakeholders.projectId, projectId));

    return results.map(r => ({
      ...r.project_stakeholders,
      stakeholder: r.stakeholders!,
    }));
  }

  async addProjectStakeholder(projectId: number, data: Omit<CreateProjectStakeholderRequest, 'projectId'>): Promise<ProjectStakeholder> {
    const [newPS] = await db
      .insert(projectStakeholders)
      .values({ ...data, projectId })
      .returning();
    return newPS;
  }

  async removeProjectStakeholder(projectId: number, stakeholderId: number): Promise<void> {
    await db
      .delete(projectStakeholders)
      .where(
        and(
          eq(projectStakeholders.projectId, projectId),
          eq(projectStakeholders.stakeholderId, stakeholderId)
        )
      );
  }

  async getProjectStages(projectId: number): Promise<(Stage & { owner?: Stakeholder })[]> {
    const results = await db
      .select()
      .from(stages)
      .leftJoin(stakeholders, eq(stages.ownerId, stakeholders.id))
      .where(eq(stages.projectId, projectId))
      .orderBy(stages.sequence);

    return results.map(r => ({
      ...r.stages,
      owner: r.stakeholders || undefined,
    }));
  }

  async createStage(projectId: number, stage: Omit<CreateStageRequest, 'projectId'>): Promise<Stage> {
    const [newStage] = await db
      .insert(stages)
      .values({ ...stage, projectId })
      .returning();
    return newStage;
  }

  async updateStage(id: number, updates: UpdateStageRequest): Promise<Stage> {
    const [updated] = await db
      .update(stages)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(stages.id, id))
      .returning();
    return updated;
  }

  async deleteStage(id: number): Promise<void> {
    await db.delete(stages).where(eq(stages.id, id));
  }

  async getAlerts(): Promise<Alert[]> {
    return await db.select().from(alerts).orderBy(desc(alerts.createdAt));
  }

  async getProjectAlerts(projectId: number): Promise<Alert[]> {
    return await db.select().from(alerts).where(eq(alerts.projectId, projectId));
  }

  async createAlert(alert: CreateAlertRequest): Promise<Alert> {
    const [newAlert] = await db.insert(alerts).values(alert).returning();
    return newAlert;
  }

  async resolveAlert(id: number): Promise<Alert> {
    const [resolved] = await db
      .update(alerts)
      .set({ isResolved: true, resolvedAt: new Date() })
      .where(eq(alerts.id, id))
      .returning();
    return resolved;
  }

  async getProjectFinancialImpacts(projectId: number): Promise<FinancialImpact[]> {
    return await db
      .select()
      .from(financialImpacts)
      .where(eq(financialImpacts.projectId, projectId))
      .orderBy(desc(financialImpacts.createdAt));
  }

  async createFinancialImpact(projectId: number, impact: Omit<CreateFinancialImpactRequest, 'projectId'>): Promise<FinancialImpact> {
    const [newImpact] = await db
      .insert(financialImpacts)
      .values({ ...impact, projectId })
      .returning();
    return newImpact;
  }

  async getUserRole(userId: string): Promise<AppRole> {
    const [role] = await db.select().from(userRoles).where(eq(userRoles.userId, userId));
    return (role?.role as AppRole) || "viewer";
  }

  async setUserRole(userId: string, role: AppRole, assignedBy?: string): Promise<UserRole> {
    const existing = await db.select().from(userRoles).where(eq(userRoles.userId, userId));
    if (existing.length > 0) {
      const [updated] = await db
        .update(userRoles)
        .set({ role, assignedBy })
        .where(eq(userRoles.userId, userId))
        .returning();
      return updated;
    }
    const [created] = await db
      .insert(userRoles)
      .values({ userId, role, assignedBy })
      .returning();
    return created;
  }

  async getAllUsersWithRoles(): Promise<UserWithRole[]> {
    const allUsers = await db.select().from(users);
    const allRoles = await db.select().from(userRoles);
    const roleMap = new Map(allRoles.map(r => [r.userId, r.role as AppRole]));

    return allUsers.map(user => ({
      id: user.id,
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      profileImageUrl: user.profileImageUrl,
      role: roleMap.get(user.id) || "viewer",
      createdAt: user.createdAt,
    }));
  }

  async createManualUser(data: { username: string; password: string; firstName: string; lastName: string; email: string; role: AppRole }, assignedBy?: string): Promise<UserWithRole> {
    const existingByEmail = await db.select().from(users).where(eq(users.email, data.email));
    if (existingByEmail.length > 0) {
      throw new Error("A user with this email already exists");
    }
    const existingByUsername = await db.select().from(users).where(eq(users.username, data.username));
    if (existingByUsername.length > 0) {
      throw new Error("A user with this username already exists");
    }
    const bcrypt = await import("bcryptjs");
    const hashedPassword = await bcrypt.hash(data.password, 10);
    const [newUser] = await db
      .insert(users)
      .values({
        username: data.username,
        password: hashedPassword,
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
      })
      .returning();
    await db.insert(userRoles).values({
      userId: newUser.id,
      role: data.role,
      assignedBy,
    });
    return {
      id: newUser.id,
      username: newUser.username,
      email: newUser.email,
      firstName: newUser.firstName,
      lastName: newUser.lastName,
      profileImageUrl: newUser.profileImageUrl,
      role: data.role,
      createdAt: newUser.createdAt,
    };
  }

  async createActivityLog(log: { userId: string; userName?: string; action: string; entityType: string; entityId?: number; details?: string }): Promise<ActivityLog> {
    const [created] = await db.insert(activityLogs).values(log).returning();
    return created;
  }

  async getActivityLogs(filters?: { userId?: string; action?: string; entityType?: string }): Promise<ActivityLog[]> {
    const conditions = [];
    if (filters?.userId) conditions.push(eq(activityLogs.userId, filters.userId));
    if (filters?.action) conditions.push(eq(activityLogs.action, filters.action));
    if (filters?.entityType) conditions.push(eq(activityLogs.entityType, filters.entityType));

    if (conditions.length > 0) {
      return await db.select().from(activityLogs).where(and(...conditions)).orderBy(desc(activityLogs.createdAt));
    }
    return await db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt));
  }

  async getProjectComments(projectId: number): Promise<Comment[]> {
    return await db.select().from(comments).where(eq(comments.projectId, projectId)).orderBy(desc(comments.createdAt));
  }

  async createComment(data: { projectId: number; stageId?: number; userId: string; userName?: string; content: string }): Promise<Comment> {
    const [created] = await db.insert(comments).values(data).returning();
    return created;
  }

  async deleteComment(id: number): Promise<void> {
    await db.delete(comments).where(eq(comments.id, id));
  }

  async getSubTask(id: number): Promise<SubTask | null> {
    const [result] = await db.select().from(subTasks).where(eq(subTasks.id, id));
    return result || null;
  }

  async getStage(id: number): Promise<any | null> {
    const [result] = await db.select().from(stages).where(eq(stages.id, id));
    return result || null;
  }

  async getStageSubTasks(stageId: number): Promise<SubTask[]> {
    return await db.select().from(subTasks).where(eq(subTasks.stageId, stageId)).orderBy(subTasks.createdAt);
  }

  async createSubTask(data: CreateSubTaskRequest): Promise<SubTask> {
    const [created] = await db.insert(subTasks).values(data).returning();
    return created;
  }

  async updateSubTask(id: number, updates: UpdateSubTaskRequest): Promise<SubTask> {
    const [updated] = await db
      .update(subTasks)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(subTasks.id, id))
      .returning();
    return updated;
  }

  async deleteSubTask(id: number): Promise<void> {
    await db.delete(subTasks).where(eq(subTasks.id, id));
  }

  async getProjectRisks(projectId: number): Promise<ProjectRisk[]> {
    return await db.select().from(projectRisks).where(eq(projectRisks.projectId, projectId)).orderBy(desc(projectRisks.createdAt));
  }

  async createProjectRisk(data: CreateProjectRiskRequest): Promise<ProjectRisk> {
    const [created] = await db.insert(projectRisks).values(data).returning();
    return created;
  }

  async updateProjectRisk(id: number, updates: UpdateProjectRiskRequest): Promise<ProjectRisk> {
    const [updated] = await db
      .update(projectRisks)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(projectRisks.id, id))
      .returning();
    return updated;
  }

  async deleteProjectRisk(id: number): Promise<void> {
    await db.delete(projectRisks).where(eq(projectRisks.id, id));
  }

  async getContractorPenalties(projectId: number): Promise<ContractorPenalty[]> {
    return await db.select().from(contractorPenalties).where(eq(contractorPenalties.projectId, projectId)).orderBy(desc(contractorPenalties.createdAt));
  }

  async createContractorPenalty(data: InsertContractorPenalty): Promise<ContractorPenalty> {
    const [created] = await db.insert(contractorPenalties).values(data).returning();
    return created;
  }

  async updateContractorPenalty(id: number, updates: Partial<ContractorPenalty>): Promise<ContractorPenalty> {
    const [updated] = await db
      .update(contractorPenalties)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(contractorPenalties.id, id))
      .returning();
    return updated;
  }

  async deleteContractorPenalty(id: number): Promise<void> {
    await db.delete(contractorPenalties).where(eq(contractorPenalties.id, id));
  }

  async getNotifications(userId: string): Promise<Notification[]> {
    return await db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt));
  }

  async createNotification(data: InsertNotification): Promise<Notification> {
    const [created] = await db.insert(notifications).values(data).returning();
    return created;
  }

  async markNotificationRead(id: number): Promise<void> {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.id, id));
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, userId));
  }

  async getProjectTemplates(): Promise<ProjectTemplate[]> {
    return await db.select().from(projectTemplates).orderBy(desc(projectTemplates.createdAt));
  }

  async createProjectTemplate(data: InsertProjectTemplate): Promise<ProjectTemplate> {
    const [created] = await db.insert(projectTemplates).values(data).returning();
    return created;
  }

  async deleteProjectTemplate(id: number): Promise<void> {
    await db.delete(projectTemplates).where(eq(projectTemplates.id, id));
  }

  async getSystemSetting(key: string): Promise<string | null> {
    const [row] = await db.select().from(systemSettings).where(eq(systemSettings.key, key));
    return row?.value ?? null;
  }

  async setSystemSetting(key: string, value: string, updatedBy?: string): Promise<void> {
    await db
      .insert(systemSettings)
      .values({ key, value, updatedAt: new Date(), updatedBy })
      .onConflictDoUpdate({
        target: systemSettings.key,
        set: { value, updatedAt: new Date(), updatedBy },
      });
  }

  async getAllSystemSettings(): Promise<Record<string, string>> {
    const rows = await db.select().from(systemSettings);
    const result: Record<string, string> = {};
    for (const row of rows) result[row.key] = row.value;
    return result;
  }

  async getProjectChangeRequests(projectId: number): Promise<ChangeRequest[]> {
    return await db.select().from(changeRequests).where(eq(changeRequests.projectId, projectId)).orderBy(desc(changeRequests.createdAt));
  }

  async createChangeRequest(data: InsertChangeRequest): Promise<ChangeRequest> {
    const [created] = await db.insert(changeRequests).values(data).returning();
    return created;
  }

  async updateChangeRequest(id: number, updates: Partial<ChangeRequest>): Promise<ChangeRequest> {
    const [updated] = await db
      .update(changeRequests)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(changeRequests.id, id))
      .returning();
    return updated;
  }

  async deleteChangeRequest(id: number): Promise<void> {
    await db.delete(changeRequests).where(eq(changeRequests.id, id));
  }

  async getProjectCostForecasts(projectId: number): Promise<CostForecast[]> {
    return await db.select().from(costForecasts).where(eq(costForecasts.projectId, projectId)).orderBy(desc(costForecasts.createdAt));
  }

  async createCostForecast(data: InsertCostForecast): Promise<CostForecast> {
    const [created] = await db.insert(costForecasts).values(data).returning();
    return created;
  }

  async updateCostForecast(id: number, updates: Partial<CostForecast>): Promise<CostForecast> {
    const [updated] = await db
      .update(costForecasts)
      .set(updates)
      .where(eq(costForecasts.id, id))
      .returning();
    return updated;
  }

  async getUserDashboardWidgets(userId: string): Promise<DashboardWidget[]> {
    return await db.select().from(dashboardWidgets).where(eq(dashboardWidgets.userId, userId)).orderBy(dashboardWidgets.position);
  }

  async saveUserDashboardWidgets(userId: string, widgets: { widgetType: string; position: number; visible: boolean }[]): Promise<DashboardWidget[]> {
    await db.delete(dashboardWidgets).where(eq(dashboardWidgets.userId, userId));
    if (widgets.length === 0) return [];
    const values = widgets.map(w => ({ userId, widgetType: w.widgetType, position: w.position, visible: w.visible }));
    return await db.insert(dashboardWidgets).values(values).returning();
  }

  async getAllRoles(): Promise<CustomRole[]> {
    return await db.select().from(customRoles).orderBy(customRoles.name);
  }

  async createRole(data: { name: string; displayName: string; description?: string }): Promise<CustomRole> {
    const [role] = await db.insert(customRoles).values({
      name: data.name,
      displayName: data.displayName,
      description: data.description || null,
      isSystem: false,
    }).returning();
    return role;
  }

  async updateRole(id: number, data: { displayName?: string; description?: string }): Promise<CustomRole> {
    const [updated] = await db.update(customRoles).set(data).where(eq(customRoles.id, id)).returning();
    return updated;
  }

  async deleteRole(id: number): Promise<void> {
    const [role] = await db.select().from(customRoles).where(eq(customRoles.id, id));
    if (role?.isSystem) throw new Error("Cannot delete system role");
    const usersWithRole = await db.select().from(userRoles).where(eq(userRoles.role, role.name));
    if (usersWithRole.length > 0) throw new Error("Cannot delete role with assigned users");
    await db.delete(rolePermissions).where(eq(rolePermissions.role, role.name));
    await db.delete(customRoles).where(eq(customRoles.id, id));
  }

  async getRolePermissions(role: string): Promise<RolePermission[]> {
    return await db.select().from(rolePermissions).where(eq(rolePermissions.role, role));
  }

  async getAllRolePermissions(): Promise<RolePermission[]> {
    return await db.select().from(rolePermissions);
  }

  async setRolePermissions(role: string, permissions: { permission: string; allowed: boolean }[]): Promise<RolePermission[]> {
    await db.delete(rolePermissions).where(eq(rolePermissions.role, role));
    if (permissions.length === 0) return [];
    const values = permissions.map(p => ({ role, permission: p.permission, allowed: p.allowed }));
    return await db.insert(rolePermissions).values(values).returning();
  }

  async hasPermission(userId: string, permission: PermissionKey): Promise<boolean> {
    const role = await this.getUserRole(userId);
    if (role === "admin") return true;

    const saved = await db.select().from(rolePermissions)
      .where(and(eq(rolePermissions.role, role), eq(rolePermissions.permission, permission)));

    if (saved.length > 0) {
      return saved[0].allowed;
    }

    const defaults = DEFAULT_ROLE_PERMISSIONS[role];
    if (defaults) {
      return defaults.includes(permission);
    }
    return false;
  }
}

export const storage = new DatabaseStorage();
