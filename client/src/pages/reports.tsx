import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { Clock, DollarSign, Users, ShieldCheck, AlertTriangle, CheckCircle2, TrendingDown, FileDown, Presentation, Loader2 } from "lucide-react";
import type { ProjectWithDetails, Stakeholder } from "@shared/schema";
import pptxgen from "pptxgenjs";

function calculateWorkingDaysElapsed(startDate: Date | string | null, endDate?: Date | string | null): number {
  if (!startDate) return 0;
  const start = new Date(startDate);
  const end = endDate ? new Date(endDate) : new Date();
  let count = 0;
  const current = new Date(start);
  while (current <= end) {
    const day = current.getDay();
    if (day !== 0 && day !== 6) count++;
    current.setDate(current.getDate() + 1);
  }
  return count;
}

function getSlaStatus(percentConsumed: number, isCompleted = false): { label: string; color: string; rowClass: string } {
  if (isCompleted && percentConsumed <= 100) return { label: "On Track", color: "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-400", rowClass: "" };
  if (percentConsumed > 100) return { label: "Breached", color: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-400", rowClass: "bg-red-50/50 dark:bg-red-950/20" };
  if (percentConsumed >= 100) return { label: "Breached", color: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-400", rowClass: "bg-red-50/50 dark:bg-red-950/20" };
  if (percentConsumed >= 70) return { label: "At Risk", color: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400", rowClass: "bg-amber-50/50 dark:bg-amber-950/20" };
  return { label: "On Track", color: "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-400", rowClass: "" };
}

interface SlaRow {
  projectName: string;
  projectId: string;
  stageName: string;
  slaDays: number;
  elapsedDays: number;
  percentConsumed: number;
  status: ReturnType<typeof getSlaStatus>;
}

interface FinancialRow {
  projectName: string;
  projectId: string;
  delayCosts: number;
  penalties: number;
  risksTriggered: number;
  total: number;
}

interface StakeholderPerfRow {
  name: string;
  role: string;
  type: string;
  stagesOwned: number;
  completedOnTime: number;
  delayed: number;
  avgDelayDays: number;
  compliancePercent: number;
}

interface ReportSlide {
  type: string;
  title: string;
  subtitle?: string;
  bullets?: string[];
  metrics?: { label: string; value: string; status?: string }[];
  narrative?: string;
  projectName?: string;
}

const BRAND = {
  dark: "1a2332",
  primary: "2563eb",
  accent: "0ea5e9",
  green: "10b981",
  amber: "f59e0b",
  red: "ef4444",
  white: "ffffff",
  light: "f1f5f9",
  muted: "94a3b8",
};

function ragColor(status?: string) {
  if (status === "green") return BRAND.green;
  if (status === "amber") return BRAND.amber;
  if (status === "red") return BRAND.red;
  return BRAND.muted;
}

async function buildPptx(slides: ReportSlide[]) {
  const pptx = new pptxgen();
  pptx.defineLayout({ name: "WIDE", width: 13.33, height: 7.5 });
  pptx.layout = "WIDE";
  pptx.author = "Al Naboodah Projects PMO";
  pptx.company = "Al Naboodah Group";
  pptx.subject = "Monthly PMO Status Report";

  for (const slide of slides) {
    const s = pptx.addSlide();

    if (slide.type === "title") {
      s.background = { color: BRAND.dark };
      s.addText("AL NABOODAH", { x: 0.8, y: 1.0, w: 11.7, h: 0.6, fontSize: 16, color: BRAND.accent, fontFace: "Arial", letterSpacing: 8, bold: true });
      s.addText(slide.title, { x: 0.8, y: 2.0, w: 11.7, h: 1.5, fontSize: 36, color: BRAND.white, fontFace: "Arial", bold: true });
      s.addShape(pptx.ShapeType.rect, { x: 0.8, y: 3.7, w: 2.5, h: 0.06, fill: { color: BRAND.primary } });
      if (slide.subtitle) {
        s.addText(slide.subtitle, { x: 0.8, y: 4.0, w: 11.7, h: 0.6, fontSize: 18, color: BRAND.muted, fontFace: "Arial" });
      }
      s.addText("Confidential – For Management Use Only", { x: 0.8, y: 6.5, w: 11.7, h: 0.4, fontSize: 10, color: BRAND.muted, fontFace: "Arial", italic: true });
      continue;
    }

    s.background = { color: BRAND.white };
    s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 0.9, fill: { color: BRAND.dark } });
    s.addText(slide.title.toUpperCase(), { x: 0.8, y: 0.15, w: 11.7, h: 0.6, fontSize: 18, color: BRAND.white, fontFace: "Arial", bold: true, letterSpacing: 2 });

    if (slide.type === "kpi_dashboard" && slide.metrics) {
      const cols = Math.min(slide.metrics.length, 4);
      const rows = Math.ceil(slide.metrics.length / cols);
      const cardW = 2.7;
      const cardH = 1.5;
      const gap = 0.3;
      const startX = (13.33 - (cols * cardW + (cols - 1) * gap)) / 2;

      slide.metrics.forEach((m, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = startX + col * (cardW + gap);
        const y = 1.4 + row * (cardH + gap);
        const statusColor = ragColor(m.status);

        s.addShape(pptx.ShapeType.roundRect, { x, y, w: cardW, h: cardH, rectRadius: 0.1, fill: { color: BRAND.light }, line: { color: statusColor, width: 2 } });
        s.addText(m.value, { x, y: y + 0.2, w: cardW, h: 0.7, fontSize: 24, color: BRAND.dark, fontFace: "Arial", bold: true, align: "center" });
        s.addText(m.label, { x, y: y + 0.9, w: cardW, h: 0.4, fontSize: 10, color: BRAND.muted, fontFace: "Arial", align: "center" });
      });
    } else if (slide.type === "project_status") {
      if (slide.projectName) {
        s.addText(slide.projectName, { x: 0.8, y: 1.2, w: 11.7, h: 0.5, fontSize: 20, color: BRAND.primary, fontFace: "Arial", bold: true });
      }
      const bulletY = slide.projectName ? 1.9 : 1.2;
      if (slide.bullets?.length) {
        s.addText(
          slide.bullets.map(b => ({ text: b, options: { bullet: { type: "number" as const }, fontSize: 14, color: BRAND.dark, breakType: "n" as const, paraSpaceAfter: 8 } })),
          { x: 0.8, y: bulletY, w: 11.7, h: 4.5, fontFace: "Arial", valign: "top" }
        );
      }
      if (slide.narrative) {
        s.addText(slide.narrative, { x: 0.8, y: 6.0, w: 11.7, h: 0.8, fontSize: 11, color: BRAND.muted, fontFace: "Arial", italic: true, valign: "bottom" });
      }
    } else {
      let yPos = 1.3;
      if (slide.narrative) {
        s.addShape(pptx.ShapeType.roundRect, { x: 0.8, y: yPos, w: 11.7, h: 1.0, rectRadius: 0.08, fill: { color: BRAND.light } });
        s.addText(slide.narrative, { x: 1.0, y: yPos + 0.1, w: 11.3, h: 0.8, fontSize: 12, color: BRAND.dark, fontFace: "Arial", italic: true });
        yPos += 1.3;
      }
      if (slide.bullets?.length) {
        const isRecommendations = slide.type === "recommendations";
        s.addText(
          slide.bullets.map((b, idx) => ({
            text: isRecommendations ? `${idx + 1}. ${b}` : b,
            options: {
              bullet: isRecommendations ? false : { type: "bullet" as const },
              fontSize: 13,
              color: BRAND.dark,
              breakType: "n" as const,
              paraSpaceAfter: 10,
            },
          })),
          { x: 0.8, y: yPos, w: 11.7, h: 7.5 - yPos - 0.5, fontFace: "Arial", valign: "top" }
        );
      }
    }

    s.addText("Al Naboodah PMO – Confidential", { x: 0.5, y: 7.1, w: 6, h: 0.3, fontSize: 8, color: BRAND.muted, fontFace: "Arial" });
    s.addText(`Slide ${slides.indexOf(slide) + 1}`, { x: 10, y: 7.1, w: 2.83, h: 0.3, fontSize: 8, color: BRAND.muted, fontFace: "Arial", align: "right" });
  }

  const month = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }).replace(" ", "_");
  await pptx.writeFile({ fileName: `AlNaboodah_PMO_Report_${month}.pptx` });
}

async function buildAppOverviewPptx() {
  const pptx = new pptxgen();
  pptx.defineLayout({ name: "WIDE", width: 13.33, height: 7.5 });
  pptx.layout = "WIDE";
  pptx.author = "Al Naboodah Projects PMO";
  pptx.company = "Al Naboodah Group";
  pptx.subject = "Application Overview & Security";

  const addHeader = (s: any, title: string) => {
    s.background = { color: BRAND.white };
    s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.33, h: 0.9, fill: { color: BRAND.dark } });
    s.addText(title.toUpperCase(), { x: 0.8, y: 0.15, w: 11.7, h: 0.6, fontSize: 18, color: BRAND.white, fontFace: "Arial", bold: true, letterSpacing: 2 });
    s.addText("Al Naboodah PMO – Confidential", { x: 0.5, y: 7.1, w: 6, h: 0.3, fontSize: 8, color: BRAND.muted, fontFace: "Arial" });
  };

  const addBullets = (s: any, items: string[], y: number, h: number, fontSize = 13) => {
    s.addText(
      items.map(b => ({ text: b, options: { bullet: { type: "bullet" as const }, fontSize, color: BRAND.dark, breakType: "n" as const, paraSpaceAfter: 8 } })),
      { x: 0.8, y, w: 11.7, h, fontFace: "Arial", valign: "top" }
    );
  };

  const addSectionTitle = (s: any, title: string, y: number) => {
    s.addShape(pptx.ShapeType.rect, { x: 0.8, y, w: 11.7, h: 0.04, fill: { color: BRAND.primary } });
    s.addText(title, { x: 0.8, y: y + 0.1, w: 11.7, h: 0.45, fontSize: 16, color: BRAND.primary, fontFace: "Arial", bold: true });
  };

  // Slide 1: Title
  {
    const s = pptx.addSlide();
    s.background = { color: BRAND.dark };
    s.addText("AL NABOODAH GROUP", { x: 0.8, y: 1.0, w: 11.7, h: 0.6, fontSize: 16, color: BRAND.accent, fontFace: "Arial", letterSpacing: 8, bold: true });
    s.addText("Al Naboodah Projects", { x: 0.8, y: 2.0, w: 11.7, h: 1.0, fontSize: 40, color: BRAND.white, fontFace: "Arial", bold: true });
    s.addText("AI-Enabled PMO System", { x: 0.8, y: 2.9, w: 11.7, h: 0.7, fontSize: 28, color: BRAND.accent, fontFace: "Arial" });
    s.addShape(pptx.ShapeType.rect, { x: 0.8, y: 3.8, w: 2.5, h: 0.06, fill: { color: BRAND.primary } });
    s.addText("Application Overview & Security Architecture", { x: 0.8, y: 4.1, w: 11.7, h: 0.6, fontSize: 18, color: BRAND.muted, fontFace: "Arial" });
    const dateStr = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
    s.addText(dateStr, { x: 0.8, y: 4.8, w: 11.7, h: 0.5, fontSize: 14, color: BRAND.muted, fontFace: "Arial" });
    s.addText("Confidential – For Management Use Only", { x: 0.8, y: 6.5, w: 11.7, h: 0.4, fontSize: 10, color: BRAND.muted, fontFace: "Arial", italic: true });
  }

  // Slide 2: Table of Contents
  {
    const s = pptx.addSlide();
    addHeader(s, "Agenda");
    const items = [
      "1.  System Overview & Objectives",
      "2.  Core Modules & Features",
      "3.  Project Lifecycle Management",
      "4.  Financial Tracking & Contractor Penalties",
      "5.  Risk Management & Change Requests",
      "6.  Dashboard & Analytics",
      "7.  AI-Powered Capabilities",
      "8.  Security Architecture",
      "9.  Authentication & Session Management",
      "10. Role-Based Access Control (RBAC)",
      "11. Data Protection & Audit Trail",
      "12. Technology Stack",
    ];
    s.addText(
      items.map(b => ({ text: b, options: { fontSize: 15, color: BRAND.dark, breakType: "n" as const, paraSpaceAfter: 10 } })),
      { x: 1.5, y: 1.4, w: 10.3, h: 5.5, fontFace: "Arial", valign: "top" }
    );
  }

  // Slide 3: System Overview
  {
    const s = pptx.addSlide();
    addHeader(s, "System Overview & Objectives");
    s.addShape(pptx.ShapeType.roundRect, { x: 0.8, y: 1.3, w: 11.7, h: 1.0, rectRadius: 0.08, fill: { color: BRAND.light } });
    s.addText("Al Naboodah Projects is a comprehensive AI-enabled Project Management Office (PMO) system designed for Al Naboodah Group to manage infrastructure projects from initiation to closure.", { x: 1.0, y: 1.4, w: 11.3, h: 0.8, fontSize: 13, color: BRAND.dark, fontFace: "Arial", italic: true });
    addSectionTitle(s, "Key Objectives", 2.6);
    addBullets(s, [
      "Centralized management of all infrastructure projects with full lifecycle tracking",
      "Stakeholder SLA monitoring with automated breach alerts and escalation",
      "Delay attribution analysis with root cause identification per stage",
      "Financial impact tracking with budget vs. actual comparisons (AED)",
      "Contractor penalty management: accrued, certified, recovered, waived amounts",
      "Risk register with likelihood/impact scoring and triggered cost tracking",
      "AI-powered monthly reporting and predictive delay forecasting",
      "Executive dashboards with RAG status, KPIs, and real-time analytics",
    ], 3.2, 4.0);
  }

  // Slide 4: Core Modules
  {
    const s = pptx.addSlide();
    addHeader(s, "Core Modules & Features");
    const modules = [
      { name: "Projects", desc: "Full lifecycle management with stages, subtasks, RAG status, progress tracking" },
      { name: "Stakeholders", desc: "SLA enforcement with response/approval days, breach notifications" },
      { name: "Financials", desc: "Budget vs actual tracking, cost impact per stage, AED currency" },
      { name: "Penalties", desc: "Contractor penalty ledger: accrued, certified, recovered, waived" },
      { name: "Risks", desc: "Risk register with type, likelihood, impact, mitigation, cost/day" },
      { name: "Change Requests", desc: "Approval workflow with scope, budget, schedule impact tracking" },
      { name: "Alerts", desc: "Automated SLA breach alerts, RAG status change notifications" },
      { name: "Reports", desc: "SLA compliance, financial summaries, stakeholder performance analytics" },
    ];
    const cardW = 5.5;
    const cardH = 0.75;
    const gap = 0.15;
    modules.forEach((m, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 0.8 + col * (cardW + gap);
      const y = 1.3 + row * (cardH + gap);
      s.addShape(pptx.ShapeType.roundRect, { x, y, w: cardW, h: cardH, rectRadius: 0.06, fill: { color: BRAND.light }, line: { color: BRAND.primary, width: 1 } });
      s.addText(m.name, { x: x + 0.15, y: y + 0.05, w: 1.3, h: 0.3, fontSize: 12, color: BRAND.primary, fontFace: "Arial", bold: true });
      s.addText(m.desc, { x: x + 0.15, y: y + 0.35, w: cardW - 0.3, h: 0.35, fontSize: 10, color: BRAND.dark, fontFace: "Arial" });
    });
    addSectionTitle(s, "Additional Capabilities", 5.0);
    addBullets(s, [
      "Resource utilization dashboard with workload heat mapping across project managers",
      "Predictive delay forecasting using velocity-based analysis per project stage",
      "Customizable dashboard widgets: show/hide and reorder per user preference",
      "Bulk CSV export across Projects, Stakeholders, Alerts, and Activity Logs",
    ], 5.5, 1.8, 11);
  }

  // Slide 5: Project Lifecycle
  {
    const s = pptx.addSlide();
    addHeader(s, "Project Lifecycle Management");
    s.addShape(pptx.ShapeType.roundRect, { x: 0.8, y: 1.3, w: 11.7, h: 0.8, rectRadius: 0.08, fill: { color: BRAND.light } });
    s.addText("Projects flow through defined stages with automatic progress calculation, RAG status tracking, and delay attribution at every level.", { x: 1.0, y: 1.4, w: 11.3, h: 0.6, fontSize: 12, color: BRAND.dark, fontFace: "Arial", italic: true });

    addSectionTitle(s, "Hierarchy & Progress Chain", 2.4);
    addBullets(s, [
      "Project → Stages → Subtasks (three-level hierarchy)",
      "Subtask completion drives Stage % complete automatically",
      "Stage completion aggregates to Project overall % complete",
      "RAG status (Red/Amber/Green) assigned at project level with automated alerts on change",
    ], 2.9, 2.0);

    addSectionTitle(s, "Delay Attribution", 4.7);
    addBullets(s, [
      "Each stage tracks responsible party for delays (Client, Contractor, Consultant, Authority, Internal)",
      "Delay days and root cause recorded per stage for accountability reporting",
      "Supports delay categories: Approval Delay, Material Delay, Resource Shortage, Weather, Design Change, Permit Delay",
    ], 5.2, 2.0);
  }

  // Slide 6: Financial & Penalties
  {
    const s = pptx.addSlide();
    addHeader(s, "Financial Tracking & Contractor Penalties");
    addSectionTitle(s, "Financial Impact Tracking", 1.2);
    addBullets(s, [
      "Per-project and per-stage financial impact entries in AED",
      "Budget vs. Actual cost comparison with variance analysis",
      "Impact categories: Material Cost, Labor Cost, Equipment, Penalties, Contingency",
      "Running totals on executive dashboard with cross-project aggregation",
    ], 1.7, 2.0);

    addSectionTitle(s, "Contractor Penalty Management", 3.7);
    addBullets(s, [
      "Full penalty lifecycle: Accrued → Certified → Recovered / Waived",
      "Penalty types: Delay LD, Performance, Safety, Quality, Environmental",
      "Contractor-level aggregation with penalty status tracking",
      "Penalty amounts tracked per project with contractual reference",
      "Dashboard summary: total accrued, certified, recovered, and waived amounts",
    ], 4.2, 2.5);
  }

  // Slide 7: Risk & Change Requests
  {
    const s = pptx.addSlide();
    addHeader(s, "Risk Management & Change Requests");
    addSectionTitle(s, "Risk Register", 1.2);
    addBullets(s, [
      "Per-project risk entries with type classification (Technical, Financial, Schedule, Safety, Environmental, Legal, Resource)",
      "Likelihood × Impact scoring matrix (1-5 scale) for risk prioritization",
      "Cost per day for triggered risks, with total triggered cost tracking",
      "Risk status workflow: Open → Mitigating → Closed / Triggered",
      "Mitigation strategy documentation and owner assignment",
    ], 1.7, 2.3);

    addSectionTitle(s, "Change Request Management", 4.1);
    addBullets(s, [
      "Full approval workflow: Draft → Submitted → Under Review → Approved / Rejected → Implemented",
      "Change types: Scope, Budget, Schedule, Resource changes",
      "Impact tracking: cost impact (AED) and schedule impact (days) per request",
      "Priority levels: Critical, High, Medium, Low",
      "Approver notes and approval/rejection audit trail",
    ], 4.6, 2.5);
  }

  // Slide 8: Dashboard & Analytics
  {
    const s = pptx.addSlide();
    addHeader(s, "Dashboard & Analytics");
    addSectionTitle(s, "Executive Dashboard", 1.2);
    addBullets(s, [
      "KPI Cards: Total projects, active, completed, delayed count at a glance",
      "RAG Status Distribution: Visual chart showing Red/Amber/Green breakdown",
      "Project Status Chart: Planning, In Progress, On Hold, Completed, Cancelled distribution",
      "Projects at Risk: Filtered list of red/amber projects with quick access",
      "Delayed Stakeholders: SLA breach monitoring with breach percentage tracking",
    ], 1.7, 2.5);

    addSectionTitle(s, "Customization & Export", 4.2);
    addBullets(s, [
      "Per-user widget customization: show/hide and reorder dashboard sections",
      "Widget preferences persisted per user across sessions",
      "CSV bulk export on Projects, Stakeholders, Alerts, and Activity Logs pages",
      "AI-generated monthly PowerPoint reports with project narratives",
      "Resource utilization dashboard with per-manager workload analysis",
      "Predictive delay forecasting using historical velocity data",
    ], 4.7, 2.5);
  }

  // Slide 9: AI Capabilities
  {
    const s = pptx.addSlide();
    addHeader(s, "AI-Powered Capabilities");
    s.addShape(pptx.ShapeType.roundRect, { x: 0.8, y: 1.3, w: 11.7, h: 0.8, rectRadius: 0.08, fill: { color: BRAND.light } });
    s.addText("The system leverages OpenAI integration to provide intelligent analysis and automated report generation for PMO leadership.", { x: 1.0, y: 1.4, w: 11.3, h: 0.6, fontSize: 12, color: BRAND.dark, fontFace: "Arial", italic: true });

    addSectionTitle(s, "AI Features", 2.4);
    addBullets(s, [
      "Monthly Status Report Generation: AI analyzes all project data and produces a structured executive PowerPoint",
      "Project narratives with progress summaries, risk highlights, and recommendations",
      "KPI dashboard slides with automated RAG status interpretation",
      "Predictive Delay Forecasting: Velocity-based stage completion predictions",
      "Resource optimization suggestions based on workload distribution analysis",
    ], 2.9, 2.5);

    addSectionTitle(s, "Integration", 5.3);
    addBullets(s, [
      "Powered by OpenAI GPT models via Replit AI Integrations",
      "Structured JSON output for consistent report formatting",
      "Contextual analysis using real-time project, stage, and stakeholder data",
    ], 5.8, 1.5, 11);
  }

  // Slide 10: Security Architecture Overview
  {
    const s = pptx.addSlide();
    addHeader(s, "Security Architecture");
    s.addShape(pptx.ShapeType.roundRect, { x: 0.8, y: 1.3, w: 11.7, h: 0.8, rectRadius: 0.08, fill: { color: BRAND.light } });
    s.addText("Al Naboodah Projects implements a defense-in-depth security model with multiple layers of protection covering authentication, authorization, data integrity, and audit compliance.", { x: 1.0, y: 1.4, w: 11.3, h: 0.6, fontSize: 12, color: BRAND.dark, fontFace: "Arial", italic: true });

    const layers = [
      { name: "Authentication", desc: "Username/password with bcrypt hashing, session-based auth" },
      { name: "Authorization", desc: "Dynamic RBAC with 35 granular permissions" },
      { name: "Session Security", desc: "Server-side sessions with secure cookie configuration" },
      { name: "Data Protection", desc: "PostgreSQL with parameterized queries, input validation" },
      { name: "Audit Trail", desc: "Complete activity logging with user attribution" },
      { name: "API Security", desc: "Route-level middleware guards on all endpoints" },
    ];
    layers.forEach((l, i) => {
      const y = 2.5 + i * 0.78;
      s.addShape(pptx.ShapeType.roundRect, { x: 0.8, y, w: 11.7, h: 0.65, rectRadius: 0.06, fill: { color: i % 2 === 0 ? BRAND.light : BRAND.white }, line: { color: BRAND.primary, width: 1 } });
      s.addText(l.name, { x: 1.0, y: y + 0.05, w: 2.5, h: 0.55, fontSize: 13, color: BRAND.primary, fontFace: "Arial", bold: true, valign: "middle" });
      s.addText(l.desc, { x: 3.5, y: y + 0.05, w: 8.8, h: 0.55, fontSize: 12, color: BRAND.dark, fontFace: "Arial", valign: "middle" });
    });
  }

  // Slide 11: Authentication & Session Management
  {
    const s = pptx.addSlide();
    addHeader(s, "Authentication & Session Management");
    addSectionTitle(s, "Authentication Model", 1.2);
    addBullets(s, [
      "Custom username/password authentication managed by system administrators",
      "Password hashing using bcrypt with configurable salt rounds for secure storage",
      "No plaintext passwords stored – only bcrypt hashes persisted in database",
      "Admin-created user accounts: administrators provision credentials for all users",
      "Default admin account created on first startup (credentials should be changed immediately)",
      "Support for Replit OAuth as additional authentication method",
    ], 1.7, 2.3);

    addSectionTitle(s, "Session Management", 4.2);
    addBullets(s, [
      "Server-side session storage using PostgreSQL-backed connect-pg-simple",
      "Secure session cookies with httpOnly flag preventing client-side access",
      "Session secret stored as environment variable (never hardcoded in source)",
      "Automatic session validation on every API request via middleware",
      "Session expiration and cleanup handled by PostgreSQL TTL mechanism",
      "CSRF protection through same-origin session cookie binding",
    ], 4.7, 2.5);
  }

  // Slide 12: RBAC
  {
    const s = pptx.addSlide();
    addHeader(s, "Role-Based Access Control (RBAC)");
    addSectionTitle(s, "Dynamic Role System", 1.2);
    addBullets(s, [
      "4 system roles: Administrator, PMO Manager, Project Manager, Viewer",
      "Custom roles can be created by administrators with tailored permission sets",
      "System roles are protected and cannot be deleted from the system",
      "Custom roles cannot be deleted while users are assigned to them",
    ], 1.7, 1.5);

    addSectionTitle(s, "35 Granular Permissions", 3.3);
    const permGroups = [
      "Projects: view, create, edit, delete",
      "Stages: view, create, edit, delete, delay attribution",
      "Stakeholders: view, create, edit, delete, assign",
      "Financials: view, create",
      "Alerts: view, resolve",
      "Comments: view, create, delete any",
      "Risks: view, create, edit, delete",
      "Penalties: view, create, edit",
      "Change Requests: view, create, approve",
      "Admin: view, manage users, manage roles, view activity logs",
    ];
    addBullets(s, permGroups, 3.8, 3.5, 11);
  }

  // Slide 13: Data Protection & Audit
  {
    const s = pptx.addSlide();
    addHeader(s, "Data Protection & Audit Trail");
    addSectionTitle(s, "Data Protection", 1.2);
    addBullets(s, [
      "PostgreSQL database with parameterized queries via Drizzle ORM – prevents SQL injection",
      "Input validation using Zod schemas on all API endpoints before data processing",
      "Request body validation with type-safe insert schemas derived from database models",
      "File upload validation: MIME type checking, file size limits, secure storage paths",
      "Environment secrets managed through Replit's secure environment variable system",
      "Database connection via SSL-enabled connection string (DATABASE_URL)",
    ], 1.7, 2.3);

    addSectionTitle(s, "Comprehensive Audit Trail", 4.2);
    addBullets(s, [
      "Every create, update, and delete operation logged with timestamp and user attribution",
      "Activity log captures: action type, entity type, entity ID, details, user, timestamp",
      "Admin-only access to full audit trail with filtering by user and action type",
      "CSV export of audit logs for compliance reporting and external analysis",
      "Notification system tracks all SLA breaches, RAG changes, and system alerts",
      "Change request approval/rejection trail with approver notes preserved",
    ], 4.7, 2.5);
  }

  // Slide 14: API Security
  {
    const s = pptx.addSlide();
    addHeader(s, "API Security & Route Protection");
    addSectionTitle(s, "Middleware Guards", 1.2);
    addBullets(s, [
      "requireAuth middleware: validates active session on every protected API route",
      "requireRole middleware: enforces role-based access for admin-only and restricted operations",
      "checkPermission middleware: verifies granular permission for specific operations",
      "Admin role bypasses permission checks (always has full access)",
      "Non-admin roles checked against database permission overrides, then fallback defaults",
      "Unauthenticated requests receive 401 response; unauthorized requests receive 403",
    ], 1.7, 2.3);

    addSectionTitle(s, "Route Protection Matrix", 4.2);
    addBullets(s, [
      "GET routes: Available to authenticated users with appropriate view permissions",
      "POST/PUT routes: Require create/edit permissions for the specific resource type",
      "DELETE routes: Restricted to admin role or users with explicit delete permission",
      "Admin routes (/api/admin/*): Restricted to admin role only",
      "Approval routes: Restricted to admin and PMO manager roles",
      "All routes return structured error responses with appropriate HTTP status codes",
    ], 4.7, 2.5);
  }

  // Slide 15: Technology Stack
  {
    const s = pptx.addSlide();
    addHeader(s, "Technology Stack");

    const stacks = [
      { category: "Frontend", items: "React 18, TypeScript, Vite, TanStack Query, Wouter, Tailwind CSS, shadcn/ui, Recharts" },
      { category: "Backend", items: "Node.js, Express.js, TypeScript, Passport.js, express-session" },
      { category: "Database", items: "PostgreSQL, Drizzle ORM, connect-pg-simple (session store)" },
      { category: "Security", items: "bcrypt (password hashing), Zod (validation), httpOnly cookies, RBAC middleware" },
      { category: "AI Integration", items: "OpenAI GPT via Replit AI Integrations, pptxgenjs (report generation)" },
      { category: "Infrastructure", items: "Replit Cloud, automatic TLS/SSL, environment secrets management" },
    ];

    stacks.forEach((st, i) => {
      const y = 1.3 + i * 0.95;
      s.addShape(pptx.ShapeType.roundRect, { x: 0.8, y, w: 11.7, h: 0.82, rectRadius: 0.06, fill: { color: i % 2 === 0 ? BRAND.light : BRAND.white }, line: { color: BRAND.primary, width: 1 } });
      s.addText(st.category, { x: 1.0, y: y + 0.05, w: 2.2, h: 0.72, fontSize: 14, color: BRAND.primary, fontFace: "Arial", bold: true, valign: "middle" });
      s.addText(st.items, { x: 3.3, y: y + 0.05, w: 9.0, h: 0.72, fontSize: 12, color: BRAND.dark, fontFace: "Arial", valign: "middle" });
    });
  }

  // Slide 16: Thank You
  {
    const s = pptx.addSlide();
    s.background = { color: BRAND.dark };
    s.addText("AL NABOODAH GROUP", { x: 0.8, y: 1.5, w: 11.7, h: 0.6, fontSize: 16, color: BRAND.accent, fontFace: "Arial", letterSpacing: 8, bold: true });
    s.addText("Thank You", { x: 0.8, y: 2.5, w: 11.7, h: 1.2, fontSize: 44, color: BRAND.white, fontFace: "Arial", bold: true });
    s.addShape(pptx.ShapeType.rect, { x: 0.8, y: 3.9, w: 2.5, h: 0.06, fill: { color: BRAND.primary } });
    s.addText("Al Naboodah Projects – AI-Enabled PMO System", { x: 0.8, y: 4.3, w: 11.7, h: 0.5, fontSize: 16, color: BRAND.muted, fontFace: "Arial" });
    s.addText("For questions or access requests, contact your system administrator.", { x: 0.8, y: 5.2, w: 11.7, h: 0.5, fontSize: 13, color: BRAND.muted, fontFace: "Arial" });
    s.addText("Confidential – For Management Use Only", { x: 0.8, y: 6.5, w: 11.7, h: 0.4, fontSize: 10, color: BRAND.muted, fontFace: "Arial", italic: true });
  }

  await pptx.writeFile({ fileName: `AlNaboodah_Application_Overview_Security.pptx` });
}

export default function Reports() {
  const { toast } = useToast();
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingOverview, setIsGeneratingOverview] = useState(false);

  const generateReport = async () => {
    setIsGenerating(true);
    try {
      const res = await apiRequest("POST", "/api/ai/monthly-report");
      const data = await res.json();
      if (!data.slides || data.slides.length === 0) {
        toast({ title: "Error", description: "AI returned empty report. Please try again.", variant: "destructive" });
        return;
      }
      await buildPptx(data.slides);
      toast({ title: "Report Generated", description: "PowerPoint file has been downloaded." });
    } catch (err: any) {
      toast({ title: "Generation Failed", description: err.message || "Could not generate report. Please try again.", variant: "destructive" });
    } finally {
      setIsGenerating(false);
    }
  };

  const generateOverview = async () => {
    setIsGeneratingOverview(true);
    try {
      await buildAppOverviewPptx();
      toast({ title: "Presentation Generated", description: "Application Overview & Security PPT has been downloaded." });
    } catch (err: any) {
      toast({ title: "Generation Failed", description: err.message || "Could not generate presentation.", variant: "destructive" });
    } finally {
      setIsGeneratingOverview(false);
    }
  };

  const { data: projects, isLoading: projectsLoading } = useQuery<ProjectWithDetails[]>({
    queryKey: ["/api/projects"],
    queryFn: async () => {
      const res = await fetch("/api/projects", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch projects");
      const list = await res.json();
      const detailed = await Promise.all(
        list.map(async (p: { id: number }) => {
          const r = await fetch(`/api/projects/${p.id}`, { credentials: "include" });
          if (!r.ok) return null;
          return r.json();
        })
      );
      return detailed.filter(Boolean);
    },
  });

  const { data: stakeholders, isLoading: stakeholdersLoading } = useQuery<Stakeholder[]>({
    queryKey: ["/api/stakeholders"],
  });

  const isLoading = projectsLoading || stakeholdersLoading;

  const slaRows = useMemo<SlaRow[]>(() => {
    if (!projects) return [];
    const rows: SlaRow[] = [];
    for (const project of projects) {
      if (!project.stages) continue;
      for (const stage of project.stages) {
        if (!stage.slaWorkingDays || stage.slaWorkingDays <= 0) continue;
        const elapsed = calculateWorkingDaysElapsed(stage.actualStartDate, stage.actualEndDate);
        const pct = stage.actualStartDate ? Math.round((elapsed / stage.slaWorkingDays) * 100) : 0;
        const isCompleted = !!stage.actualEndDate || stage.status === "Completed";
        rows.push({
          projectName: project.name,
          projectId: project.projectId,
          stageName: stage.name,
          slaDays: stage.slaWorkingDays,
          elapsedDays: elapsed,
          percentConsumed: pct,
          status: getSlaStatus(pct, isCompleted),
        });
      }
    }
    return rows.sort((a, b) => b.percentConsumed - a.percentConsumed);
  }, [projects]);

  const slaSummary = useMemo(() => {
    const total = slaRows.length;
    const onTrack = slaRows.filter(r => r.status.label === "On Track").length;
    const atRisk = slaRows.filter(r => r.status.label === "At Risk").length;
    const breached = slaRows.filter(r => r.status.label === "Breached").length;
    return { total, onTrack, atRisk, breached };
  }, [slaRows]);

  const financialRows = useMemo<FinancialRow[]>(() => {
    if (!projects) return [];
    return projects.map(project => {
      const delayCosts = (project.financialImpacts || []).reduce((sum, fi) => sum + parseFloat(fi.totalCost || "0"), 0);
      const penalties = (project.contractorPenalties || []).reduce((sum, cp) => sum + parseFloat(cp.accruedPenalty || "0"), 0);
      const risksTriggered = (project.risks || []).reduce((sum, r) => sum + parseFloat(r.triggeredCost || "0"), 0);
      return {
        projectName: project.name,
        projectId: project.projectId,
        delayCosts,
        penalties,
        risksTriggered,
        total: delayCosts + penalties + risksTriggered,
      };
    }).sort((a, b) => b.total - a.total);
  }, [projects]);

  const financialSummary = useMemo(() => {
    const totalDelayCosts = financialRows.reduce((s, r) => s + r.delayCosts, 0);
    const totalPenalties = financialRows.reduce((s, r) => s + r.penalties, 0);
    const totalRecoverable = projects?.reduce((s, p) =>
      s + (p.financialImpacts || []).filter(fi => fi.isRecoverable).reduce((sum, fi) => sum + parseFloat(fi.totalCost || "0"), 0)
    , 0) || 0;
    const netImpact = totalDelayCosts + totalPenalties - totalRecoverable;
    return { totalDelayCosts, totalPenalties, totalRecoverable, netImpact };
  }, [financialRows, projects]);

  const stakeholderPerfRows = useMemo<StakeholderPerfRow[]>(() => {
    if (!projects || !stakeholders) return [];
    const perfMap = new Map<number, { name: string; role: string; type: string; stagesOwned: number; completedOnTime: number; delayed: number; totalDelayDays: number }>();

    for (const project of projects) {
      if (!project.stages) continue;
      for (const stage of project.stages) {
        if (!stage.ownerId) continue;
        if (!perfMap.has(stage.ownerId)) {
          const sh = stakeholders.find(s => s.id === stage.ownerId) || stage.owner;
          if (!sh) continue;
          perfMap.set(stage.ownerId, { name: sh.name, role: sh.role, type: sh.type, stagesOwned: 0, completedOnTime: 0, delayed: 0, totalDelayDays: 0 });
        }
        const entry = perfMap.get(stage.ownerId)!;
        entry.stagesOwned++;
        const delay = stage.delayDays || 0;
        if (delay > 0) {
          entry.delayed++;
          entry.totalDelayDays += delay;
        } else if (stage.status === "Completed") {
          entry.completedOnTime++;
        }
      }
    }

    return Array.from(perfMap.values()).map(e => ({
      ...e,
      avgDelayDays: e.delayed > 0 ? Math.round(e.totalDelayDays / e.delayed) : 0,
      compliancePercent: e.stagesOwned > 0 ? Math.round(((e.stagesOwned - e.delayed) / e.stagesOwned) * 100) : 100,
    })).sort((a, b) => a.compliancePercent - b.compliancePercent);
  }, [projects, stakeholders]);

  if (isLoading) {
    return (
      <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
        <Skeleton className="h-10 w-48 mb-8" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-28 rounded-md" />)}
        </div>
        <Skeleton className="h-96 rounded-md" />
      </div>
    );
  }

  const fmt = (n: number) => new Intl.NumberFormat("en-AE", { style: "currency", currency: "AED", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground tracking-tight" data-testid="text-reports-title">Reports</h1>
          <p className="text-muted-foreground">Cross-project analytics and compliance tracking.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Button
            size="lg"
            variant="outline"
            className="gap-2 shadow-md"
            onClick={() => generateOverview()}
            disabled={isGeneratingOverview}
            data-testid="button-generate-overview-pptx"
          >
            {isGeneratingOverview ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> Generating...</>
            ) : (
              <><FileDown className="w-5 h-5" /> App Overview & Security PPT</>
            )}
          </Button>
          <Button
            size="lg"
            className="gap-2 shadow-md"
            onClick={() => generateReport()}
            disabled={isGenerating}
            data-testid="button-generate-pptx"
          >
            {isGenerating ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> Generating Report...</>
            ) : (
              <><Presentation className="w-5 h-5" /> Generate Monthly Report</>
            )}
          </Button>
        </div>
      </div>

      <Tabs defaultValue="sla" className="space-y-6">
        <TabsList className="bg-card border flex-wrap sm:flex-nowrap" data-testid="tabs-reports">
          <TabsTrigger value="sla" data-testid="tab-sla-compliance">SLA Compliance</TabsTrigger>
          <TabsTrigger value="financial" data-testid="tab-financial-summary">Financial Summary</TabsTrigger>
          <TabsTrigger value="stakeholder" data-testid="tab-stakeholder-performance">Stakeholder Performance</TabsTrigger>
        </TabsList>

        <TabsContent value="sla" className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Stages</CardTitle>
                <Clock className="w-4 h-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold" data-testid="text-sla-total">{slaSummary.total}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">On Track</CardTitle>
                <CheckCircle2 className="w-4 h-4 text-green-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600 dark:text-green-400" data-testid="text-sla-on-track">{slaSummary.onTrack}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">At Risk</CardTitle>
                <AlertTriangle className="w-4 h-4 text-amber-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400" data-testid="text-sla-at-risk">{slaSummary.atRisk}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Breached</CardTitle>
                <AlertTriangle className="w-4 h-4 text-red-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600 dark:text-red-400" data-testid="text-sla-breached">{slaSummary.breached}</div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Project</TableHead>
                    <TableHead>Stage</TableHead>
                    <TableHead className="text-right">SLA Days</TableHead>
                    <TableHead className="text-right">Elapsed Days</TableHead>
                    <TableHead className="text-right">% Consumed</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {slaRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">No stages with SLA data found.</TableCell>
                    </TableRow>
                  ) : slaRows.map((row, idx) => (
                    <TableRow key={`${row.projectId}-${row.stageName}-${idx}`} className={row.status.rowClass} data-testid={`row-sla-${idx}`}>
                      <TableCell className="font-medium">{row.projectName}</TableCell>
                      <TableCell>{row.stageName}</TableCell>
                      <TableCell className="text-right">{row.slaDays}</TableCell>
                      <TableCell className="text-right">{row.elapsedDays}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Progress value={Math.min(row.percentConsumed, 100)} className="w-16 h-2" />
                          <span className="text-sm font-medium w-12 text-right">{row.percentConsumed}%</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`${row.status.color} no-default-hover-elevate`}>{row.status.label}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="financial" className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Delay Costs</CardTitle>
                <DollarSign className="w-4 h-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold" data-testid="text-fin-delay-costs">{fmt(financialSummary.totalDelayCosts)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Penalties</CardTitle>
                <AlertTriangle className="w-4 h-4 text-red-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600 dark:text-red-400" data-testid="text-fin-penalties">{fmt(financialSummary.totalPenalties)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Recoverable</CardTitle>
                <TrendingDown className="w-4 h-4 text-green-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600 dark:text-green-400" data-testid="text-fin-recoverable">{fmt(financialSummary.totalRecoverable)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Net Impact</CardTitle>
                <DollarSign className="w-4 h-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold" data-testid="text-fin-net-impact">{fmt(financialSummary.netImpact)}</div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Project</TableHead>
                    <TableHead className="text-right">Delay Costs</TableHead>
                    <TableHead className="text-right">Penalties</TableHead>
                    <TableHead className="text-right">Risks Triggered</TableHead>
                    <TableHead className="text-right">Total Impact</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {financialRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-8">No financial data available.</TableCell>
                    </TableRow>
                  ) : financialRows.map((row, idx) => (
                    <TableRow key={row.projectId} data-testid={`row-financial-${idx}`}>
                      <TableCell className="font-medium">{row.projectName}</TableCell>
                      <TableCell className="text-right">{fmt(row.delayCosts)}</TableCell>
                      <TableCell className="text-right">{fmt(row.penalties)}</TableCell>
                      <TableCell className="text-right">{fmt(row.risksTriggered)}</TableCell>
                      <TableCell className="text-right font-semibold">{fmt(row.total)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="stakeholder" className="space-y-6">
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Stakeholder</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Stages Owned</TableHead>
                    <TableHead className="text-right">On Time</TableHead>
                    <TableHead className="text-right">Delayed</TableHead>
                    <TableHead className="text-right">Avg Delay Days</TableHead>
                    <TableHead className="text-right">SLA Compliance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stakeholderPerfRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center text-muted-foreground py-8">No stakeholder performance data available.</TableCell>
                    </TableRow>
                  ) : stakeholderPerfRows.map((row, idx) => (
                    <TableRow key={`${row.name}-${idx}`} data-testid={`row-stakeholder-${idx}`}>
                      <TableCell className="font-medium">{row.name}</TableCell>
                      <TableCell>{row.role}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="no-default-hover-elevate">{row.type}</Badge>
                      </TableCell>
                      <TableCell className="text-right">{row.stagesOwned}</TableCell>
                      <TableCell className="text-right">{row.completedOnTime}</TableCell>
                      <TableCell className="text-right">{row.delayed}</TableCell>
                      <TableCell className="text-right">{row.avgDelayDays}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Progress value={row.compliancePercent} className="w-16 h-2" />
                          <Badge
                            variant="outline"
                            className={`no-default-hover-elevate ${
                              row.compliancePercent >= 80
                                ? "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-400"
                                : row.compliancePercent >= 50
                                ? "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400"
                                : "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-400"
                            }`}
                          >
                            {row.compliancePercent}%
                          </Badge>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
