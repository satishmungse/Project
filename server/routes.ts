import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  app.get(api.dashboard.stats.path, async (req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.projects.list.path, async (req, res) => {
    try {
      const projects = await storage.getProjects();
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.projects.get.path, async (req, res) => {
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

  app.post(api.projects.create.path, async (req, res) => {
    try {
      const bodySchema = api.projects.create.input.extend({
        approvedBudget: z.coerce.number(),
      });
      const input = bodySchema.parse(req.body);
      const project = await storage.createProject(input);
      res.status(201).json(project);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      console.error("Error creating project:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put(api.projects.update.path, async (req, res) => {
    try {
      const bodySchema = api.projects.update.input.extend({
        approvedBudget: z.coerce.number().optional(),
      });
      const input = bodySchema.parse(req.body);
      const project = await storage.updateProject(Number(req.params.id), input);
      res.json(project);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      console.error("Error updating project:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete(api.projects.delete.path, async (req, res) => {
    try {
      await storage.deleteProject(Number(req.params.id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting project:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.stakeholders.list.path, async (req, res) => {
    try {
      const stakeholders = await storage.getStakeholders();
      res.json(stakeholders);
    } catch (error) {
      console.error("Error fetching stakeholders:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.stakeholders.create.path, async (req, res) => {
    try {
      const input = api.stakeholders.create.input.parse(req.body);
      const stakeholder = await storage.createStakeholder(input);
      res.status(201).json(stakeholder);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      console.error("Error creating stakeholder:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put(api.stakeholders.update.path, async (req, res) => {
    try {
      const input = api.stakeholders.update.input.parse(req.body);
      const stakeholder = await storage.updateStakeholder(Number(req.params.id), input);
      res.json(stakeholder);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      console.error("Error updating stakeholder:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete(api.stakeholders.delete.path, async (req, res) => {
    try {
      await storage.deleteStakeholder(Number(req.params.id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting stakeholder:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.projectStakeholders.list.path, async (req, res) => {
    try {
      const projectStakeholders = await storage.getProjectStakeholders(Number(req.params.projectId));
      res.json(projectStakeholders);
    } catch (error) {
      console.error("Error fetching project stakeholders:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.projectStakeholders.add.path, async (req, res) => {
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
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      console.error("Error adding project stakeholder:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete(api.projectStakeholders.remove.path, async (req, res) => {
    try {
      await storage.removeProjectStakeholder(
        Number(req.params.projectId),
        Number(req.params.stakeholderId)
      );
      res.status(204).send();
    } catch (error) {
      console.error("Error removing project stakeholder:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.stages.list.path, async (req, res) => {
    try {
      const stages = await storage.getProjectStages(Number(req.params.projectId));
      res.json(stages);
    } catch (error) {
      console.error("Error fetching stages:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.stages.create.path, async (req, res) => {
    try {
      const bodySchema = api.stages.create.input.extend({
        sequence: z.coerce.number(),
        ownerId: z.coerce.number().optional(),
        slaWorkingDays: z.coerce.number(),
        delayDays: z.coerce.number().optional(),
      });
      const input = bodySchema.parse(req.body);
      const stage = await storage.createStage(Number(req.params.projectId), input);
      res.status(201).json(stage);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      console.error("Error creating stage:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put(api.stages.update.path, async (req, res) => {
    try {
      const bodySchema = api.stages.update.input.extend({
        sequence: z.coerce.number().optional(),
        ownerId: z.coerce.number().optional(),
        slaWorkingDays: z.coerce.number().optional(),
        delayDays: z.coerce.number().optional(),
      });
      const input = bodySchema.parse(req.body);
      const stage = await storage.updateStage(Number(req.params.id), input);
      res.json(stage);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      console.error("Error updating stage:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete(api.stages.delete.path, async (req, res) => {
    try {
      await storage.deleteStage(Number(req.params.id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting stage:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.alerts.list.path, async (req, res) => {
    try {
      const alerts = await storage.getAlerts();
      res.json(alerts);
    } catch (error) {
      console.error("Error fetching alerts:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch(api.alerts.resolve.path, async (req, res) => {
    try {
      const alert = await storage.resolveAlert(Number(req.params.id));
      res.json(alert);
    } catch (error) {
      console.error("Error resolving alert:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get(api.financialImpacts.list.path, async (req, res) => {
    try {
      const impacts = await storage.getProjectFinancialImpacts(Number(req.params.projectId));
      res.json(impacts);
    } catch (error) {
      console.error("Error fetching financial impacts:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post(api.financialImpacts.create.path, async (req, res) => {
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
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      console.error("Error creating financial impact:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  await seedDatabase();

  return httpServer;
}

async function seedDatabase() {
  try {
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

    console.log("Database seeded successfully!");
  } catch (error) {
    console.error("Error seeding database:", error);
  }
}
