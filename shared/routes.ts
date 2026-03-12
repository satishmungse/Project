import { z } from 'zod';
import { 
  insertProjectSchema, 
  insertStakeholderSchema, 
  insertProjectStakeholderSchema,
  insertStageSchema,
  insertAlertSchema,
  insertFinancialImpactSchema,
  insertCommentSchema,
} from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

export const api = {
  dashboard: {
    stats: {
      method: 'GET' as const,
      path: '/api/dashboard/stats' as const,
      responses: {
        200: z.object({
          totalProjects: z.number(),
          activeProjects: z.number(),
          delayedProjects: z.number(),
          totalDelayDays: z.number(),
          totalFinancialImpact: z.string(),
          redProjects: z.number(),
          amberProjects: z.number(),
          greenProjects: z.number(),
          unresolvedAlerts: z.number(),
        }),
      },
    },
  },
  projects: {
    list: {
      method: 'GET' as const,
      path: '/api/projects' as const,
      responses: {
        200: z.array(z.any()),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/projects/:id' as const,
      responses: {
        200: z.any(),
        404: errorSchemas.notFound,
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/projects' as const,
      input: insertProjectSchema,
      responses: {
        201: z.any(),
        400: errorSchemas.validation,
      },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/projects/:id' as const,
      input: insertProjectSchema.partial(),
      responses: {
        200: z.any(),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/projects/:id' as const,
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    },
  },
  stakeholders: {
    list: {
      method: 'GET' as const,
      path: '/api/stakeholders' as const,
      responses: {
        200: z.array(z.any()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/stakeholders' as const,
      input: insertStakeholderSchema,
      responses: {
        201: z.any(),
        400: errorSchemas.validation,
      },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/stakeholders/:id' as const,
      input: insertStakeholderSchema.partial(),
      responses: {
        200: z.any(),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/stakeholders/:id' as const,
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    },
  },
  projectStakeholders: {
    list: {
      method: 'GET' as const,
      path: '/api/projects/:projectId/stakeholders' as const,
      responses: {
        200: z.array(z.any()),
      },
    },
    add: {
      method: 'POST' as const,
      path: '/api/projects/:projectId/stakeholders' as const,
      input: insertProjectStakeholderSchema.omit({ projectId: true }),
      responses: {
        201: z.any(),
        400: errorSchemas.validation,
      },
    },
    remove: {
      method: 'DELETE' as const,
      path: '/api/projects/:projectId/stakeholders/:stakeholderId' as const,
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    },
  },
  stages: {
    list: {
      method: 'GET' as const,
      path: '/api/projects/:projectId/stages' as const,
      responses: {
        200: z.array(z.any()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/projects/:projectId/stages' as const,
      input: insertStageSchema.omit({ projectId: true }),
      responses: {
        201: z.any(),
        400: errorSchemas.validation,
      },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/stages/:id' as const,
      input: insertStageSchema.partial().omit({ projectId: true }),
      responses: {
        200: z.any(),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/stages/:id' as const,
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    },
  },
  alerts: {
    list: {
      method: 'GET' as const,
      path: '/api/alerts' as const,
      responses: {
        200: z.array(z.any()),
      },
    },
    resolve: {
      method: 'PATCH' as const,
      path: '/api/alerts/:id/resolve' as const,
      responses: {
        200: z.any(),
        404: errorSchemas.notFound,
      },
    },
  },
  financialImpacts: {
    list: {
      method: 'GET' as const,
      path: '/api/projects/:projectId/financial-impacts' as const,
      responses: {
        200: z.array(z.any()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/projects/:projectId/financial-impacts' as const,
      input: insertFinancialImpactSchema.omit({ projectId: true }),
      responses: {
        201: z.any(),
        400: errorSchemas.validation,
      },
    },
  },
  admin: {
    users: {
      method: 'GET' as const,
      path: '/api/admin/users' as const,
      responses: {
        200: z.array(z.object({
          id: z.string(),
          email: z.string().nullable(),
          firstName: z.string().nullable(),
          lastName: z.string().nullable(),
          profileImageUrl: z.string().nullable(),
          role: z.enum(['admin', 'pmo_manager', 'project_manager', 'viewer']),
          createdAt: z.string().nullable(),
        })),
        403: errorSchemas.notFound,
      },
    },
    createUser: {
      method: 'POST' as const,
      path: '/api/admin/users' as const,
      input: z.object({
        username: z.string().min(3, "Username must be at least 3 characters"),
        password: z.string().min(6, "Password must be at least 6 characters"),
        firstName: z.string().min(1, "First name is required"),
        lastName: z.string().min(1, "Last name is required"),
        email: z.string().email("Valid email is required"),
        role: z.enum(['admin', 'pmo_manager', 'project_manager', 'viewer']).default('viewer'),
      }),
      responses: {
        201: z.any(),
        400: errorSchemas.validation,
        403: errorSchemas.notFound,
      },
    },
    assignRole: {
      method: 'PUT' as const,
      path: '/api/admin/users/:id/role' as const,
      input: z.object({
        role: z.enum(['admin', 'pmo_manager', 'project_manager', 'viewer']),
      }),
      responses: {
        200: z.any(),
        400: errorSchemas.validation,
        403: errorSchemas.notFound,
        404: errorSchemas.notFound,
      },
    },
  },
  activityLogs: {
    list: {
      method: 'GET' as const,
      path: '/api/activity-logs' as const,
      query: z.object({
        userId: z.string().optional(),
        action: z.string().optional(),
        entityType: z.string().optional(),
        limit: z.coerce.number().optional(),
        offset: z.coerce.number().optional(),
      }).optional(),
      responses: {
        200: z.array(z.object({
          id: z.number(),
          userId: z.string(),
          userName: z.string().nullable(),
          action: z.string(),
          entityType: z.string(),
          entityId: z.number().nullable(),
          details: z.string().nullable(),
          createdAt: z.string().nullable(),
        })),
      },
    },
  },
  comments: {
    list: {
      method: 'GET' as const,
      path: '/api/projects/:projectId/comments' as const,
      responses: {
        200: z.array(z.any()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/projects/:projectId/comments' as const,
      input: insertCommentSchema.omit({ projectId: true }),
      responses: {
        201: z.any(),
        400: errorSchemas.validation,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/comments/:id' as const,
      responses: {
        204: z.void(),
        403: errorSchemas.notFound,
        404: errorSchemas.notFound,
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}

export type ProjectInput = z.infer<typeof api.projects.create.input>;
export type ProjectResponse = z.infer<typeof api.projects.get.responses[200]>;
export type StakeholderInput = z.infer<typeof api.stakeholders.create.input>;
export type StageInput = z.infer<typeof api.stages.create.input>;
export type DashboardStatsResponse = z.infer<typeof api.dashboard.stats.responses[200]>;
export type RoleAssignmentInput = z.infer<typeof api.admin.assignRole.input>;
export type CommentInput = z.infer<typeof api.comments.create.input>;
export type ActivityLogQuery = z.infer<NonNullable<typeof api.activityLogs.list.query>>;
