# Al Naboodah Projects - AI-Enabled Infrastructure Project Tracking & SLA Management System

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
19. **Timeline / Gantt Chart** - Visual project timeline with stage bars, color coding by status, today marker, filters
20. **Dashboard Filters** - Filter dashboard charts/tables by business unit, priority, status, RAG (KPI cards stay unfiltered)
21. **Project Clone** - One-click clone of a project with its stages and stakeholder assignments
22. **Auto-calculation** - Stage percentComplete auto-calculated from subtask completion, project percentComplete from stage averages
23. **Subtask SLA Tracking** - Subtask-level SLA status (On Track, At Risk, Breached, Completed) based on working days elapsed
24. **Escalation Workflow** - SLA notifications escalated to stakeholders based on their configured escalation level
25. **Project Change Log** - Field-level change tracking on project updates with activity timeline in project details
26. **Email Notifications** - SendGrid-powered email alerts for SLA breaches, status/RAG changes, task assignments, and escalation notifications with branded HTML templates
27. **External Task Assignment** - Assign tasks to people without system access via email; they receive a secure link to view and update their task status without logging in
28. **Email Notification Toggle** - Admin can enable/disable all email notifications from Settings tab in Admin panel; stored in system_settings table
29. **Email Approval Actions** - Notification emails include action buttons (Acknowledge Alert, Resolve Alert, Start Task, Complete Task) allowing recipients to act directly from email without logging in; uses secure token-based links with 7-day expiry
30. **Change Request Management** - Full CRUD for project-level change requests (Scope/Budget/Schedule/Resource) with approval workflow (Draft→Submitted→Under Review→Approved/Rejected→Implemented), approve/reject with notes, admin delete
31. **Predictive Delay Forecasting** - Velocity-based stage completion predictions; calculates working-day velocity, estimated remaining days, risk levels (Low/Medium/High/Critical), predicted end dates; pie chart risk distribution
32. **Resource Utilization Dashboard** - Per-stakeholder workload view: active projects, stages, tasks, delay days, utilization bar chart; type filter, search, overloaded toggle
33. **Audit Trail CSV Export** - Server-side CSV export of all activity logs (admin only) + client-side CSV export on Projects, Stakeholders, Alerts pages with BOM for Excel compatibility
34. **Custom Dashboard Widgets** - Show/hide and reorder dashboard sections (KPI Cards, Filters, RAG Chart, Status Chart, Projects at Risk, Delayed Stakeholders, Project Table, Stakeholder Table) via Sheet panel with toggle switches and arrow buttons; persisted per user via /api/dashboard/widgets
35. **Mobile-Responsive Views** - Tailwind responsive classes across all pages: overflow-x-auto tables, flex-wrap filters, responsive grid columns, touch-friendly controls
36. **AI Cost Forecasts** - AI analyzes projects for upcoming costs from delays (rental extensions, trade licenses, standby charges, insurance, permits, etc). "Cost Forecasts" tab in project details with Generate/Approve/Dismiss workflow. Approved forecasts create financial impact entries automatically.

## Access Control Roles (Dynamic RBAC)
- **admin** - Full access: manage users, assign roles, delete projects/stakeholders, manage templates (system role)
- **pmo_manager** - Create/edit projects, stages, stakeholders, financial impacts, penalties (system role)
- **project_manager** - Create/edit projects, stages, stakeholders, financial impacts, penalties (system role)
- **viewer** - Read-only access to all data, default role for new users (system role)
- Custom roles can be created/deleted from Admin panel (system roles cannot be deleted)
- 35 granular permissions across projects, stages, stakeholders, financials, alerts, comments, risks, penalties, change_requests, admin
- Admin role always has all permissions (bypass check); other roles check DB first, then DEFAULT_ROLE_PERMISSIONS fallback
- Default admin account: username `admin`, password `admin123` (created on first startup)
- Admin can create new users with username/password and assign any role from Admin panel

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
- `projectAttachments` - File attachments for projects, stages, and subtasks (projectId, stageId?, subTaskId?, fileName, originalName, mimeType, fileSize, uploadedBy)
- `changeRequests` - Project change requests with approval workflow (type, status, impact, approver)
- `dashboardWidgets` - Per-user dashboard widget config (widgetType, position, visible)
- `customRoles` - Role definitions (name, displayName, description, isSystem)
- `rolePermissions` - Per-role permission overrides (role, permission, allowed)
- `costForecasts` - AI-generated cost alerts with approval workflow (costType, title, estimatedAmount, urgency, status, approvedBy, financialImpactId)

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
- `/api/admin/users/:id` - Admin: edit user details (PUT: firstName, lastName, email)
- `/api/admin/users/:id/role` - Admin: assign role
- `/api/admin/users/:id/reset-password` - Admin: reset user password (POST: { newPassword })
- `/api/projects/import` - Bulk import projects from CSV/JSON (POST: { projects: [...] })
- `/api/projects/:id/clone` - Clone project with stages and stakeholders (POST)
- `/api/projects/:projectId/activity-logs` - Project-level activity logs (GET)
- `/api/activity-logs` - Activity log listing with filters
- `/api/activity-logs/export` - CSV export of audit trail (admin only)
- `/api/projects/:projectId/change-requests` - Change request CRUD (GET/POST)
- `/api/change-requests/:id` - Change request update (PUT)
- `/api/change-requests/:id/approve` - Approve/reject change request (PUT, admin/pmo_manager)
- `/api/resource-utilization` - Resource workload aggregation (GET)
- `/api/delay-forecast` - Velocity-based delay predictions (GET)
- `/api/dashboard/widgets` - User dashboard widget config (GET/PUT)
- `/api/projects/:projectId/cost-forecasts` - AI cost forecasts (GET list, POST /generate)
- `/api/cost-forecasts/:id/approve` - Approve forecast → creates financial impact (PUT)
- `/api/cost-forecasts/:id/dismiss` - Dismiss forecast with optional reason (PUT)
- `/api/admin/roles` - Role CRUD (GET/POST/PUT/DELETE, admin only)
- `/api/admin/permissions` - Permission matrix (GET: full matrix, PUT /:role: update role perms)
- `/api/projects/:projectId/comments` - Comment CRUD
- `/api/projects/:projectId/attachments` - Project file attachments (GET/POST)
- `/api/stages/:stageId/attachments` - Stage file attachments (GET/POST)
- `/api/subtasks/:subTaskId/attachments` - Subtask file attachments (GET/POST)
- `/api/attachments/:id/download` - Download attachment file
- `/api/attachments/:id` - Delete attachment (DELETE)

## AI Features (OpenAI via Replit AI Integrations - gpt-5.2)
1. **Risk Predictor** - AI analyzes project data (SLA consumption, delays, budget, alerts, risks) and returns risk score (0-100), risk level, factors, and recommendations
2. **Executive Summary Generator** - One-click natural language portfolio or single-project briefing in markdown
3. **Budget Variance Analysis** - AI projects final cost, calculates CPI, identifies budget risk factors
4. **SLA Forecasting** - Predicts breach dates and likelihood per stage based on velocity
5. **Delay Root Cause Analysis** - AI analyzes delayed stages, suggests root cause and corrective actions
6. **AI Action Assistant** - Voice-enabled floating chat that can both answer questions AND execute actions (add costs, update projects/stages, add comments, add risks). Uses speech-to-text (Web Speech API), parses natural language into structured actions via OpenAI, shows confirmation cards before execution, then performs the action via API
7. **Smart Notifications** - AI-generated notifications from SLA engine, status changes, RAG alerts, task assignments
8. **Monthly Report Generator** - AI generates structured slide content, then pptxgenjs builds a branded PowerPoint with title, KPI dashboard, per-project status, financials, risks, and recommendations

## AI API Routes
- POST `/api/ai/risk-prediction/:projectId` - Risk analysis with score/factors/recommendations
- POST `/api/ai/delay-analysis/:projectId/:stageId` - Delay root cause analysis
- POST `/api/ai/executive-summary` - Executive briefing (body: { projectId?: number })
- POST `/api/ai/monthly-report` - Generate structured slide data for PowerPoint report
- POST `/api/ai/sla-forecast/:projectId` - SLA breach predictions
- POST `/api/ai/query` - Natural language Q&A (body: { question: string })
- POST `/api/ai/budget-analysis/:projectId` - Budget variance analysis
- POST `/api/ai/parse-action` - Parse natural language into structured action (body: { text: string })
- POST `/api/ai/execute-action` - Execute a confirmed action (body: { intent, projectId, stageId?, parameters })

## Key Files
- `shared/schema.ts` - Database schema and types
- `server/routes.ts` - Express route handlers with auth middleware + seed data
- `server/storage.ts` - Database storage layer (DatabaseStorage)
- `server/sla-engine.ts` - SLA percentage calculation and auto-alert generation
- `server/email-service.ts` - SendGrid email notification service (SLA alerts, status changes, task assignments)
- `server/ai-service.ts` - AI intelligence functions (risk, delay, summary, SLA forecast, budget, chat)
- `server/replit_integrations/auth/` - Replit Auth module (DO NOT MODIFY)
- `server/replit_integrations/audio/client.ts` - OpenAI client (Replit AI Integrations)
- `server/db.ts` - Database connection
- `client/src/App.tsx` - App shell with routing, AI chat widget
- `client/src/pages/ai-insights.tsx` - AI Insights page (5 tabs: Risk, Summary, Budget, SLA, Delay)
- `client/src/components/ai-chat.tsx` - Floating AI chat widget
- `client/src/pages/my-work.tsx` - My Work / Home screen
- `client/src/pages/dashboard.tsx` - Executive dashboard
- `client/src/pages/projects/index.tsx` - Project list with Grid/Kanban views
- `client/src/pages/timeline.tsx` - Gantt chart / timeline view with project stages, color coding, today marker
- `client/src/pages/projects/details.tsx` - Project detail with tabs (Overview, Stakeholders, Stages, Risks, Penalties, Financial, Alerts, Comments, Activity)
- `client/src/pages/stakeholders.tsx` - Stakeholder management
- `client/src/pages/alerts.tsx` - Alert management
- `client/src/pages/reports.tsx` - Reports (SLA Compliance, Financial Summary, Stakeholder Performance)
- `client/src/pages/admin.tsx` - Admin panel (Users, Activity Logs, Access Control, Templates)
- `client/src/pages/resources.tsx` - Resource Utilization dashboard with workload table and charts
- `client/src/pages/forecasting.tsx` - Predictive Delay Forecasting with velocity analysis
- `client/src/components/app-sidebar.tsx` - Sidebar with role-based nav items + notification bell

## Design System
- **Theme**: Dark-first design — all CSS variables in `:root` are dark theme values (no `.dark` class toggle needed)
- **Colors**: Background `hsl(225 18% 10%)`, Card `hsl(225 18% 13%)`, Primary violet `hsl(258 60% 60%)`
- **Fonts**: Figtree (body), Poppins (headings/display via `font-display`)
- Sidebar: dark navy `--sidebar: 225 22% 8%`, active violet `--sidebar-accent: 258 45% 22%`
- Nav icons use colorful per-item colors (violet, sky, emerald, amber, rose, teal, fuchsia, orange)
- Badges use translucent colored backgrounds with matching text (e.g., `bg-emerald-500/20 text-emerald-400`)
- Project ID format: `PRJ-YYYY-NNN` (auto-generated server-side)
- Penalty ledger actions: accrue, certify, recover, waive (with reason + approver)
- SLA thresholds: 70% (Medium/At Risk), 85% (High/SLA Warning), 100% (Critical/SLA Breach)
