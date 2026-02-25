# InfraTrack - AI-Enabled Infrastructure Project Tracking & SLA Management System

## Overview
A comprehensive PMO (Project Management Office) system for tracking infrastructure projects, stakeholder SLAs, delays, and financial impacts. Built for managing large portfolios of infrastructure projects involving multiple internal and external stakeholders. Currency: AED.

## Architecture
- **Frontend**: React + TypeScript with Vite, Shadcn UI, TanStack Query, Wouter routing
- **Backend**: Express.js API server with Replit Auth (OpenID Connect)
- **Database**: PostgreSQL with Drizzle ORM
- **Styling**: Tailwind CSS with dark mode support
- **Auth**: Replit Auth with role-based access control (RBAC)

## Core Features
1. **Dashboard** - Executive overview with RAG status, delay stats, financial impact summary (Project-wise & Stakeholder-wise tabs)
2. **Projects** - Full CRUD for infrastructure projects with status/priority/RAG tracking
3. **Stakeholders** - Directory management with role types (Internal/External/Contractor/Consultant)
4. **Stage Tracking** - Project stages with SLA monitoring, delay attribution, responsible party
5. **Sub-Tasks** - Per-stage sub-tasks with cost tracking (estimated & actual), assignee, dates, status
6. **Risk Register** - Project-level risk management with risk types (Rental, Contractor Standby, Penalty, etc.), likelihood/impact matrix, cost-per-day, mitigation plans, and trigger mechanism to record financial impact from delays
7. **Financial Impact** - Track delay costs, contractor penalties, recoverable amounts
8. **Alerts** - SLA breach warnings with severity levels and resolution tracking
9. **Authentication** - Replit Auth with login/logout flows
10. **Role-Based Access Control** - 4 roles: Admin, PMO Manager, Project Manager, Viewer
11. **Admin Panel** - User management with role assignment, activity log viewing
12. **Activity Logs** - Full audit trail of all mutations (create/update/delete/role changes)
13. **Comments** - Project-level commenting system for collaboration

## Access Control Roles
- **admin** - Full access: manage users, assign roles, delete projects/stakeholders
- **pmo_manager** - Create/edit projects, stages, stakeholders, financial impacts
- **project_manager** - Create/edit projects, stages, stakeholders, financial impacts
- **viewer** - Read-only access to all data (default role for new users)
- First user to sign in is auto-assigned admin role

## Data Model (shared/schema.ts)
- `users` - Auth users (Replit Auth managed)
- `sessions` - Session storage (Replit Auth managed)
- `userRoles` - Role assignments (admin, pmo_manager, project_manager, viewer)
- `activityLogs` - Audit trail for all changes
- `comments` - Project/stage comments
- `projects` - Main project records with budget, dates, RAG status
- `stakeholders` - People and organizations involved in projects
- `projectStakeholders` - Junction table linking stakeholders to projects with SLA config
- `stages` - Project stages with SLA tracking and delay attribution
- `subTasks` - Sub-tasks per stage with cost tracking (estimated/actual), assignee, dates
- `projectRisks` - Risk register entries with type, likelihood, impact, cost/day, triggered cost
- `alerts` - System alerts for SLA breaches and risks
- `financialImpacts` - Financial impact records per project/stage

## API Routes (shared/routes.ts)
- `/api/auth/user` - Current authenticated user
- `/api/me/role` - Current user's role
- `/api/login` / `/api/logout` - Auth flows
- `/api/dashboard/stats` - Dashboard statistics
- `/api/projects` - CRUD for projects (POST/PUT/DELETE require auth + editor role)
- `/api/stakeholders` - CRUD for stakeholders
- `/api/projects/:projectId/stakeholders` - Project stakeholder assignments
- `/api/projects/:projectId/stages` - Stage management
- `/api/stages/:id` - Stage updates
- `/api/alerts` - Alert listing and resolution
- `/api/projects/:projectId/financial-impacts` - Financial impact records
- `/api/stages/:stageId/subtasks` - Sub-task CRUD per stage
- `/api/subtasks/:id` - Sub-task update/delete
- `/api/projects/:projectId/risks` - Risk register CRUD
- `/api/risks/:id` - Risk update/delete
- `/api/admin/users` - Admin: list all users with roles / POST to create new user
- `/api/admin/users/:id/role` - Admin: assign role to user
- `/api/activity-logs` - Activity log listing with filters
- `/api/projects/:projectId/comments` - Comment CRUD

## Key Files
- `shared/schema.ts` - Database schema and types (exports auth models)
- `shared/models/auth.ts` - Auth-related schema (users, sessions)
- `shared/routes.ts` - API contract definitions
- `server/routes.ts` - Express route handlers with auth middleware + seed data
- `server/storage.ts` - Database storage layer (DatabaseStorage)
- `server/replit_integrations/auth/` - Replit Auth module (OIDC, session, user storage)
- `server/db.ts` - Database connection
- `client/src/pages/landing.tsx` - Landing page for unauthenticated users
- `client/src/pages/admin.tsx` - Admin panel (user management + activity logs)
- `client/src/pages/` - React page components
- `client/src/hooks/use-auth.ts` - Auth state hook
- `client/src/hooks/` - Data fetching hooks (TanStack Query)
- `client/src/components/app-sidebar.tsx` - Sidebar with role-based nav items
