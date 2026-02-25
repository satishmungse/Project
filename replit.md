# InfraTrack - AI-Enabled Infrastructure Project Tracking & SLA Management System

## Overview
A comprehensive PMO (Project Management Office) system for Al Naboodah — tracking infrastructure projects from initiation to closure with stakeholder SLAs, delay attribution, financial impacts, contractor penalty ledgers, risk registers, and executive dashboards. Currency: AED.

## Architecture
- **Frontend**: React + TypeScript with Vite, Shadcn UI, TanStack Query, Wouter routing
- **Backend**: Express.js API server with Passport.js local authentication
- **Database**: PostgreSQL with Drizzle ORM
- **Styling**: Tailwind CSS with dark mode support
- **Auth**: Username/password authentication with bcrypt hashing, session-based (Passport.js local strategy), RBAC
- **SLA Engine**: `server/sla-engine.ts` — auto-generates alerts at 70%/85%/100% thresholds using working-day calculation

## Core Features
1. **My Work** - Personal task dashboard with assigned sub-tasks, at-risk stages, recent notifications, quick stats
2. **Dashboard** - Executive overview with RAG status, delay stats, financial impact summary, penalty accrued/recovered, projects at risk, top delayed stakeholders
3. **Projects** - Full CRUD with Grid and Kanban views, drag-and-drop status changes, template-based creation
4. **Stakeholders** - Directory management with role types (Internal/External/Contractor/Consultant)
5. **Stage Tracking** - Project stages with SLA monitoring, % complete, delay attribution, responsible party
6. **Sub-Tasks** - Per-stage sub-tasks with cost tracking, SLA days, % complete, assignee, dates, status
7. **Risk Register** - Project-level risk management with types, likelihood/impact matrix, cost-per-day, mitigation plans, trigger mechanism
8. **Contractor Penalty Ledger** - Full lifecycle: accrue, certify, recover, waive with audit trail per project
9. **Financial Impact** - Track delay costs, contractor penalties, recoverable amounts
10. **Alerts** - SLA breach warnings with severity levels and resolution tracking
11. **Reports** - SLA Compliance, Financial Summary, Stakeholder Performance tabs
12. **Notifications** - In-app notification bell (sidebar header) with unread count badge, popover dropdown, mark-as-read / mark-all-read, auto-generated from SLA engine, status changes, RAG alerts, and sub-task assignments
13. **Authentication** - Username/password auth with login/logout flows
14. **Role-Based Access Control** - 4 roles: Admin, PMO Manager, Project Manager, Viewer
15. **Admin Panel** - User management, activity logs, access control matrix, project template management
16. **Activity Logs** - Full audit trail of all mutations
17. **Comments** - Project-level commenting system
18. **Stakeholder Gate** - Projects cannot be activated without at least 1 stakeholder assigned

## Access Control Roles
- **admin** - Full access: manage users, assign roles, delete projects/stakeholders, manage templates
- **pmo_manager** - Create/edit projects, stages, stakeholders, financial impacts, penalties
- **project_manager** - Create/edit projects, stages, stakeholders, financial impacts, penalties
- **viewer** - Read-only access to all data (default role for new users)
- Default admin account: username `admin`, password `admin123` (created on first startup)
- Admin can create new users with username/password and assign roles from Admin panel

## Data Model (shared/schema.ts)
- `users` - User accounts with username, hashed password, email, name
- `sessions` - Session storage (PostgreSQL-backed)
- `userRoles` - Role assignments (admin, pmo_manager, project_manager, viewer)
- `activityLogs` - Audit trail for all changes
- `comments` - Project/stage comments
- `projects` - Main project records with budget, dates, RAG status, location, targetGoLiveDate, percentComplete
- `stakeholders` - People and organizations involved in projects
- `projectStakeholders` - Junction table linking stakeholders to projects with SLA config
- `stages` - Project stages with SLA tracking, delay attribution, percentComplete
- `subTasks` - Sub-tasks per stage with cost tracking, SLA days, percentComplete
- `projectRisks` - Risk register entries with type, likelihood, impact, cost/day, triggered cost
- `alerts` - System alerts for SLA breaches and risks
- `financialImpacts` - Financial impact records per project/stage
- `contractorPenalties` - Penalty ledger: accrued, certified, recovered, waived amounts per contractor
- `notifications` - In-app notifications with type, read status, link
- `projectTemplates` - Reusable project templates with stage definitions (JSON)

## API Routes
- `/api/auth/user` - Current authenticated user
- `/api/me/role` - Current user's role
- `/api/login` / `/api/logout` - Auth flows
- `/api/dashboard/stats` - Dashboard statistics (includes penalty totals)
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
- `/api/projects/:projectId/penalties` - Contractor penalty CRUD
- `/api/penalties/:id` - Penalty update/delete
- `/api/notifications` - User notifications (GET, mark read, mark all read)
- `/api/templates` - Project templates (CRUD, admin only for create/delete)
- `/api/projects/:projectId/check-sla` - Run SLA engine check
- `/api/admin/users` - Admin: list/create users
- `/api/admin/users/:id/role` - Admin: assign role
- `/api/activity-logs` - Activity log listing with filters
- `/api/projects/:projectId/comments` - Comment CRUD

## Key Files
- `shared/schema.ts` - Database schema and types
- `server/routes.ts` - Express route handlers with auth middleware + seed data
- `server/storage.ts` - Database storage layer (DatabaseStorage)
- `server/sla-engine.ts` - SLA percentage calculation and auto-alert generation
- `server/replit_integrations/auth/` - Replit Auth module (DO NOT MODIFY)
- `server/db.ts` - Database connection
- `client/src/App.tsx` - App shell with routing, notification bell, user menu
- `client/src/pages/my-work.tsx` - My Work / Home screen
- `client/src/pages/dashboard.tsx` - Executive dashboard
- `client/src/pages/projects/index.tsx` - Project list with Grid/Kanban views
- `client/src/pages/projects/details.tsx` - Project detail with tabs (Overview, Stakeholders, Stages, Risks, Penalties, Financial, Alerts, Comments)
- `client/src/pages/stakeholders.tsx` - Stakeholder management
- `client/src/pages/alerts.tsx` - Alert management
- `client/src/pages/reports.tsx` - Reports (SLA Compliance, Financial Summary, Stakeholder Performance)
- `client/src/pages/admin.tsx` - Admin panel (Users, Activity Logs, Access Control, Templates)
- `client/src/components/app-sidebar.tsx` - Sidebar with role-based nav items

## Design System
- Sidebar: dark navy `--sidebar-background: 222 47% 14%`, active blue `--sidebar-accent: 213 94% 58%`
- Project ID format: `PRJ-YYYY-NNN` (auto-generated server-side)
- Penalty ledger actions: accrue, certify, recover, waive (with reason + approver)
- SLA thresholds: 70% (Medium/At Risk), 85% (High/SLA Warning), 100% (Critical/SLA Breach)
