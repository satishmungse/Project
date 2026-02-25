import { db } from "./db";
import {
  projects,
  stakeholders,
  projectStakeholders,
  stages,
  alerts,
  financialImpacts,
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
  type ProjectWithDetails,
  type DashboardStats,
} from "@shared/schema";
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

    return {
      totalProjects: allProjects.length,
      activeProjects: activeProjects.length,
      delayedProjects: delayedProjects.length,
      totalDelayDays,
      totalFinancialImpact: totalFinancialImpact.toFixed(2),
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

        return {
          ...project,
          stakeholders: projectStakeholdersList.map(ps => ({
            ...ps.project_stakeholders,
            stakeholder: ps.stakeholders!,
          })),
          stages: stagesList.map(s => ({
            ...s.stages,
            owner: s.stakeholders || undefined,
          })),
          alerts: alertsList,
          financialImpacts: impactsList,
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

    return {
      ...project,
      stakeholders: projectStakeholdersList.map(ps => ({
        ...ps.project_stakeholders,
        stakeholder: ps.stakeholders!,
      })),
      stages: stagesList.map(s => ({
        ...s.stages,
        owner: s.stakeholders || undefined,
      })),
      alerts: alertsList,
      financialImpacts: impactsList,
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
}

export const storage = new DatabaseStorage();
