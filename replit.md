# InfraTrack - AI-Enabled Infrastructure Project Tracking & SLA Management System

## Overview
A comprehensive PMO (Project Management Office) system for tracking infrastructure projects, stakeholder SLAs, delays, and financial impacts. Built for managing large portfolios of infrastructure projects involving multiple internal and external stakeholders.

## Architecture
- **Frontend**: React + TypeScript with Vite, Shadcn UI, TanStack Query, Wouter routing
- **Backend**: Express.js API server
- **Database**: PostgreSQL with Drizzle ORM
- **Styling**: Tailwind CSS with dark mode support

## Core Features
1. **Dashboard** - Executive overview with RAG status, delay stats, financial impact summary
2. **Projects** - Full CRUD for infrastructure projects with status/priority/RAG tracking
3. **Stakeholders** - Directory management with role types (Internal/External/Contractor/Consultant)
4. **Stage Tracking** - Project stages with SLA monitoring, delay attribution, responsible party
5. **Financial Impact** - Track delay costs, contractor penalties, recoverable amounts
6. **Alerts** - SLA breach warnings with severity levels and resolution tracking

## Data Model (shared/schema.ts)
- `projects` - Main project records with budget, dates, RAG status
- `stakeholders` - People and organizations involved in projects
- `projectStakeholders` - Junction table linking stakeholders to projects with SLA config
- `stages` - Project stages with SLA tracking and delay attribution
- `alerts` - System alerts for SLA breaches and risks
- `financialImpacts` - Financial impact records per project/stage

## API Routes (shared/routes.ts)
- `/api/dashboard/stats` - Dashboard statistics
- `/api/projects` - CRUD for projects
- `/api/stakeholders` - CRUD for stakeholders
- `/api/projects/:projectId/stakeholders` - Project stakeholder assignments
- `/api/projects/:projectId/stages` - Stage management
- `/api/stages/:id` - Stage updates
- `/api/alerts` - Alert listing and resolution
- `/api/projects/:projectId/financial-impacts` - Financial impact records

## Key Files
- `shared/schema.ts` - Database schema and types
- `shared/routes.ts` - API contract definitions
- `server/routes.ts` - Express route handlers with seed data
- `server/storage.ts` - Database storage layer (DatabaseStorage)
- `server/db.ts` - Database connection
- `client/src/pages/` - React page components
- `client/src/hooks/` - Data fetching hooks (TanStack Query)
- `client/src/components/ui-badges.tsx` - RAG, Status, Severity badge components
