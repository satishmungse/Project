import { z } from 'zod';
import { 
  insertProjectSchema, 
  insertStakeholderSchema, 
  insertProjectStakeholderSchema,
  insertStageSchema,
  insertAlertSchema,
  insertFinancialImpactSchema,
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
