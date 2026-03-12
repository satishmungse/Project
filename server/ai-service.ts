import OpenAI from "openai";
import type { ProjectWithDetails, DashboardStats, Stage } from "@shared/schema";
import type { Notification } from "@shared/schema";

let _openai: OpenAI | null = null;

function getOpenAI(): OpenAI {
  if (!_openai) {
    const apiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error("OpenAI API key not configured. Set AI_INTEGRATIONS_OPENAI_API_KEY or OPENAI_API_KEY environment variable.");
    }
    _openai = new OpenAI({
      apiKey,
      baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
    });
  }
  return _openai;
}

function summarizeProject(p: ProjectWithDetails): string {
  const stages = p.stages?.map(s => {
    const sla = s.slaWorkingDays || 0;
    const delay = s.delayDays || 0;
    const pct = (s as any).percentComplete || 0;
    return `  - Stage "${s.name}": status=${s.status}, SLA=${sla}d, delay=${delay}d, %complete=${pct}, owner=${(s as any).owner?.name || "N/A"}, delayReason=${s.delayReason || "none"}`;
  }).join("\n") || "  No stages";

  const risks = p.risks?.map(r =>
    `  - Risk: ${r.description}, likelihood=${r.likelihood}, impact=${r.impact}, status=${r.status}, estimatedCost=${r.estimatedTotalCost}`
  ).join("\n") || "  No risks";

  const penalties = p.contractorPenalties?.map(cp =>
    `  - Contractor: ${cp.contractorName}, accrued=${cp.accruedPenalty}, certified=${cp.certifiedPenalty}, recovered=${cp.recoveredPenalty}`
  ).join("\n") || "  No penalties";

  const financials = p.financialImpacts?.map(fi =>
    `  - ${fi.impactType}: totalCost=${fi.totalCost}, recoverable=${fi.isRecoverable}`
  ).join("\n") || "  No financial impacts";

  const alerts = p.alerts?.filter(a => !a.isResolved).map(a =>
    `  - [${a.severity}] ${a.type}: ${a.message}`
  ).join("\n") || "  No active alerts";

  return `Project: ${p.name} (${p.projectId})
  Business Unit: ${p.businessUnit || "N/A"}
  Type: ${p.projectType || "N/A"}
  Priority: ${p.priority || "N/A"}
  Status: ${p.status}, RAG: ${p.ragStatus}
  Budget: AED ${p.approvedBudget || 0}
  PMO Owner: ${p.pmoOwner || "N/A"}
  Planned: ${p.plannedStartDate || "N/A"} to ${p.plannedEndDate || "N/A"}
  Actual Start: ${p.actualStartDate || "Not started"}
  % Complete: ${p.percentComplete || 0}%
  Stakeholders: ${p.stakeholders?.length || 0}
Stages:
${stages}
Active Alerts:
${alerts}
Risks:
${risks}
Financial Impacts:
${financials}
Contractor Penalties:
${penalties}`;
}

export interface RiskPrediction {
  riskScore: number;
  riskLevel: "Low" | "Medium" | "High" | "Critical";
  factors: { factor: string; severity: string; detail: string }[];
  recommendations: string[];
  summary: string;
}

export async function generateRiskPrediction(project: ProjectWithDetails): Promise<RiskPrediction> {
  const prompt = `You are an AI risk analyst for infrastructure and construction projects in the UAE. Analyze this project and provide a risk prediction.

${summarizeProject(project)}

Today's date: ${new Date().toISOString().split("T")[0]}

Provide a JSON response with:
- riskScore: 0-100 (0=no risk, 100=critical)
- riskLevel: "Low"|"Medium"|"High"|"Critical"
- factors: array of { factor: string, severity: "Low"|"Medium"|"High"|"Critical", detail: string }
- recommendations: array of actionable recommendations
- summary: 2-3 sentence executive summary of risk posture

Consider: SLA consumption, delay patterns, budget utilization, number of active alerts, risk register items, contractor penalties, stakeholder coverage, and timeline pressure.`;

  const response = await getOpenAI().chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    max_completion_tokens: 2000,
  });

  return JSON.parse(response.choices[0]?.message?.content || "{}");
}

export interface DelayAnalysis {
  rootCause: string;
  contributingFactors: string[];
  recommendations: string[];
  similarPatterns: string;
  estimatedRecoveryDays: number;
  impactAssessment: string;
}

export async function generateDelayAnalysis(project: ProjectWithDetails, stage?: any): Promise<DelayAnalysis> {
  const stageSection = stage ? `
Stage Being Analyzed:
  Name: ${stage.name}
  Status: ${stage.status}
  SLA Working Days: ${stage.slaWorkingDays || "N/A"}
  Delay Days: ${stage.delayDays || 0}
  Delay Reason (if recorded): ${stage.delayReason || "Not recorded"}
  Responsible Party: ${stage.responsibleParty || "Not assigned"}
  Owner: ${(stage as any).owner?.name || "N/A"}
  Planned: ${stage.plannedStartDate || "N/A"} to ${stage.plannedEndDate || "N/A"}
  Actual Start: ${stage.actualStartDate || "Not started"}
  % Complete: ${(stage as any).percentComplete || 0}%` : `
No stages have been defined for this project yet. Analyze potential delay risks based on the project context.`;

  const prompt = `You are an AI project management analyst specializing in infrastructure projects in the UAE. Analyze this project${stage ? "'s delayed/in-progress stage" : ""} and identify root causes of potential delays.

Project Context:
${summarizeProject(project)}
${stageSection}

Today's date: ${new Date().toISOString().split("T")[0]}

Provide a JSON response with:
- rootCause: most likely root cause of the delay or potential delay risk
- contributingFactors: array of contributing factors
- recommendations: array of specific corrective actions
- similarPatterns: description of common patterns in similar projects
- estimatedRecoveryDays: estimated working days to recover from the delay (use 0 if no delay yet)
- impactAssessment: how this delay or risk impacts the overall project`;

  const response = await getOpenAI().chat.completions.create({
    model: "gpt-5.2",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    max_completion_tokens: 2000,
  });

  return JSON.parse(response.choices[0]?.message?.content || "{}");
}

export async function generateExecutiveSummary(
  projects: ProjectWithDetails[],
  stats: DashboardStats,
  singleProjectId?: number
): Promise<string> {
  const projectData = singleProjectId
    ? projects.filter(p => p.id === singleProjectId).map(summarizeProject).join("\n\n")
    : projects.map(summarizeProject).join("\n\n");

  const statsText = `Portfolio Stats:
  Total Projects: ${stats.totalProjects}
  Active: ${stats.activeProjects}
  Delayed: ${stats.delayedProjects}
  Total Delay Days: ${stats.totalDelayDays}
  Financial Impact: AED ${stats.totalFinancialImpact}
  Penalties Accrued: AED ${stats.totalPenaltiesAccrued}
  Penalties Recovered: AED ${stats.totalPenaltiesRecovered}
  RAG: Red=${stats.redProjects}, Amber=${stats.amberProjects}, Green=${stats.greenProjects}
  Unresolved Alerts: ${stats.unresolvedAlerts}`;

  const scope = singleProjectId ? "this specific project" : "the entire portfolio";
  const prompt = `You are a senior PMO executive writing a briefing for Al Naboodah leadership. Generate a professional executive summary for ${scope}.

${statsText}

${projectData}

Today's date: ${new Date().toISOString().split("T")[0]}

Write a clear, professional executive summary in markdown format covering:
1. **Portfolio/Project Overview** - Current state and health
2. **Key Highlights** - Notable achievements or milestones
3. **Areas of Concern** - Risks, delays, and issues requiring attention
4. **Financial Summary** - Budget status, penalties, and financial exposure
5. **Recommended Actions** - Top 3-5 priority actions for leadership

Use AED for all currency amounts. Be specific with project names and numbers. Keep it concise but comprehensive (300-500 words).`;

  const response = await getOpenAI().chat.completions.create({
    model: "gpt-5.2",
    messages: [{ role: "user", content: prompt }],
    max_completion_tokens: 3000,
  });

  return response.choices[0]?.message?.content || "Unable to generate summary.";
}

export interface SlaForecast {
  stageForecasts: {
    stageId: number;
    stageName: string;
    currentConsumption: number;
    predictedBreachDate: string | null;
    breachLikelihood: "Low" | "Medium" | "High" | "Very High";
    daysUntilBreach: number | null;
    recommendation: string;
  }[];
  overallAssessment: string;
}

export async function generateSlaForecast(project: ProjectWithDetails): Promise<SlaForecast> {
  const prompt = `You are an AI SLA analyst for infrastructure projects. Predict SLA breach likelihood for each active stage.

${summarizeProject(project)}

Today's date: ${new Date().toISOString().split("T")[0]}

For each active (non-completed, non-cancelled) stage, provide a JSON response with:
- stageForecasts: array of {
    stageId: number,
    stageName: string,
    currentConsumption: percentage of SLA days consumed so far,
    predictedBreachDate: ISO date string when SLA will likely be breached (null if unlikely),
    breachLikelihood: "Low"|"Medium"|"High"|"Very High",
    daysUntilBreach: estimated working days until breach (null if unlikely),
    recommendation: specific action to prevent breach
  }
- overallAssessment: 2-3 sentence overall SLA health assessment

Consider velocity of work, historical delay patterns in the project, and typical infrastructure project timelines in the UAE.`;

  const response = await getOpenAI().chat.completions.create({
    model: "gpt-5.2",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    max_completion_tokens: 2000,
  });

  return JSON.parse(response.choices[0]?.message?.content || '{"stageForecasts":[],"overallAssessment":""}');
}

export async function queryProjects(
  question: string,
  projects: ProjectWithDetails[],
  stats: DashboardStats
): Promise<string> {
  const projectSummaries = projects.map(summarizeProject).join("\n\n---\n\n");

  const statsText = `Portfolio Stats:
  Total Projects: ${stats.totalProjects}, Active: ${stats.activeProjects}, Delayed: ${stats.delayedProjects}
  Total Delay Days: ${stats.totalDelayDays}
  Financial Impact: AED ${stats.totalFinancialImpact}
  Penalties Accrued: AED ${stats.totalPenaltiesAccrued}, Recovered: AED ${stats.totalPenaltiesRecovered}
  RAG: Red=${stats.redProjects}, Amber=${stats.amberProjects}, Green=${stats.greenProjects}
  Unresolved Alerts: ${stats.unresolvedAlerts}`;

  const prompt = `You are an AI assistant for Al Naboodah's PMO system (Al Naboodah Projects). Answer the user's question based on the project data below. Be specific, use real project names, numbers, and dates. Use AED for currency. Keep answers concise and actionable.

${statsText}

Projects Data:
${projectSummaries}

Today's date: ${new Date().toISOString().split("T")[0]}

User Question: ${question}

Answer in markdown format. If the question cannot be answered from the data, say so clearly.`;

  const response = await getOpenAI().chat.completions.create({
    model: "gpt-5.2",
    messages: [{ role: "user", content: prompt }],
    max_completion_tokens: 2000,
  });

  return response.choices[0]?.message?.content || "I couldn't generate an answer. Please try rephrasing your question.";
}

export interface BudgetAnalysis {
  budgetHealth: "Healthy" | "At Risk" | "Over Budget" | "Critical";
  approvedBudget: number;
  spentToDate: number;
  varianceAmount: number;
  variancePercent: number;
  projectedFinalCost: number;
  costPerformanceIndex: number;
  analysis: string;
  recommendations: string[];
  riskFactors: string[];
}

export async function generateBudgetAnalysis(project: ProjectWithDetails): Promise<BudgetAnalysis> {
  const prompt = `You are a financial analyst specializing in infrastructure project budgets in the UAE (AED currency). Analyze this project's budget health.

${summarizeProject(project)}

Today's date: ${new Date().toISOString().split("T")[0]}

Calculate and provide a JSON response with:
- budgetHealth: "Healthy"|"At Risk"|"Over Budget"|"Critical"
- approvedBudget: the approved budget amount
- spentToDate: estimated amount spent based on % complete and financial impacts
- varianceAmount: difference between planned and actual spending (negative = over budget)
- variancePercent: variance as percentage
- projectedFinalCost: estimated total cost at completion based on current burn rate
- costPerformanceIndex: CPI value (>1 is good, <1 is over budget)
- analysis: 3-4 sentence narrative analysis of budget status
- recommendations: array of specific budget recommendations
- riskFactors: array of budget risk factors

Consider: approved budget, financial impacts recorded, contractor penalties, delay costs, % complete vs budget consumed, and typical cost overrun patterns in UAE infrastructure projects.`;

  const response = await getOpenAI().chat.completions.create({
    model: "gpt-5.2",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    max_completion_tokens: 2000,
  });

  return JSON.parse(response.choices[0]?.message?.content || "{}");
}

export interface MonthlyReportSlide {
  type: "title" | "executive_summary" | "project_status" | "financial_overview" | "risk_overview" | "recommendations" | "kpi_dashboard";
  title: string;
  subtitle?: string;
  bullets?: string[];
  metrics?: { label: string; value: string; status?: "green" | "amber" | "red" }[];
  narrative?: string;
  projectName?: string;
}

export interface ParsedAction {
  intent: "add_cost" | "update_project" | "update_stage" | "add_comment" | "add_risk" | "query" | "unknown";
  projectName?: string;
  projectId?: number;
  stageName?: string;
  stageId?: number;
  parameters: Record<string, any>;
  summary: string;
  confirmationMessage: string;
}

export async function parseActionFromText(
  text: string,
  projects: ProjectWithDetails[]
): Promise<ParsedAction> {
  const projectList = projects.map(p => `ID:${p.id} Name:"${p.name}" (${p.projectId})`).join("\n");
  const stageList = projects.flatMap(p => (p.stages || []).map(s => `ProjectID:${p.id} StageID:${s.id} StageName:"${s.name}" Status:${s.status}`)).join("\n");

  const prompt = `You are an AI assistant for Al Naboodah's PMO system (Al Naboodah Projects). Parse the user's natural language instruction into a structured action.

Available projects:
${projectList}

Available stages:
${stageList}

User said: "${text}"

Determine the intent and extract parameters. Return a JSON object with:
- intent: one of "add_cost", "update_project", "update_stage", "add_comment", "add_risk", "query"
  - "add_cost": adding an expense/invoice/cost entry to a project
  - "update_project": changing project status, RAG, progress %, description
  - "update_stage": changing stage status, progress, delay info
  - "add_comment": adding a note/comment to a project
  - "add_risk": adding a risk entry to a project
  - "query": just asking a question (not an action)
- projectName: matched project name (if applicable)
- projectId: matched project numeric ID (if applicable)
- stageName: matched stage name (if applicable)
- stageId: matched stage numeric ID (if applicable)
- parameters: object with action-specific fields:
  For add_cost: { category, description, amount, vendor, invoiceRef }
  For update_project: { status?, ragStatus?, percentComplete?, description? }
  For update_stage: { status?, percentComplete?, delayDays?, delayReason?, responsibleParty? }
  For add_comment: { content }
  For add_risk: { riskType, description, likelihood, impact, mitigationPlan }
  For query: { question }
- summary: human-readable summary of what will be done (1-2 sentences)
- confirmationMessage: friendly message asking user to confirm (e.g. "I'll add a cost of AED 50,000 for steel materials to Dubai Marina Office Fitout. Shall I proceed?")

Match project/stage names flexibly (partial matches OK). If the user mentions an amount with currency, extract just the number. Use "Other" as default cost category if not specified. Infer reasonable defaults.`;

  const response = await getOpenAI().chat.completions.create({
    model: "gpt-5.2",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    max_completion_tokens: 1500,
  });

  return JSON.parse(response.choices[0]?.message?.content || '{"intent":"unknown","parameters":{},"summary":"Could not parse action","confirmationMessage":"Sorry, I couldn\'t understand that request."}');
}

export async function generateMonthlyReport(
  projects: ProjectWithDetails[],
  stats: DashboardStats
): Promise<MonthlyReportSlide[]> {
  const projectData = projects.map(summarizeProject).join("\n\n");

  const statsText = `Portfolio Stats:
  Total Projects: ${stats.totalProjects}
  Active: ${stats.activeProjects}
  Delayed: ${stats.delayedProjects}
  Total Delay Days: ${stats.totalDelayDays}
  Financial Impact: AED ${stats.totalFinancialImpact}
  Penalties Accrued: AED ${stats.totalPenaltiesAccrued}
  Penalties Recovered: AED ${stats.totalPenaltiesRecovered}
  RAG: Red=${stats.redProjects}, Amber=${stats.amberProjects}, Green=${stats.greenProjects}
  Unresolved Alerts: ${stats.unresolvedAlerts}`;

  const reportMonth = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });

  const prompt = `You are a senior PMO executive at Al Naboodah preparing a monthly status report presentation for senior management. Generate structured slide content for a professional PowerPoint presentation.

${statsText}

${projectData}

Today's date: ${new Date().toISOString().split("T")[0]}
Report Period: ${reportMonth}

Generate a JSON response with a "slides" array. Each slide object must have:
- type: one of "title", "executive_summary", "kpi_dashboard", "project_status", "financial_overview", "risk_overview", "recommendations"
- title: slide title
- subtitle: optional subtitle
- bullets: array of bullet point strings (keep each under 80 chars)
- metrics: array of {label, value, status} where status is "green"/"amber"/"red" (for KPI slides)
- narrative: 2-3 sentence paragraph (for summary slides)
- projectName: project name (for project_status slides only)

Generate these slides in order:
1. Title slide (type:"title") - "Al Naboodah PMO Monthly Status Report" with month/year subtitle
2. Executive Summary (type:"executive_summary") - 4-6 key bullets + narrative overview
3. KPI Dashboard (type:"kpi_dashboard") - 6-8 metrics with RAG status indicators
4. One "project_status" slide per project - each with 4-6 bullets covering status, progress, SLA, budget, key issues
5. Financial Overview (type:"financial_overview") - budget utilization, penalties, cost exposure
6. Risk Overview (type:"risk_overview") - top risks, SLA concerns, delay patterns
7. Recommendations (type:"recommendations") - 5-7 actionable items for leadership

Use AED currency. Be specific with numbers and project names. Keep bullets concise and executive-friendly.`;

  const response = await getOpenAI().chat.completions.create({
    model: "gpt-5.2",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    max_completion_tokens: 4000,
  });

  const parsed = JSON.parse(response.choices[0]?.message?.content || '{"slides":[]}');
  return parsed.slides || [];
}

export interface CostForecastItem {
  costType: string;
  title: string;
  description: string;
  estimatedAmount: number;
  triggerDate: string | null;
  urgency: "Low" | "Medium" | "High" | "Critical";
  relatedStageName?: string;
  relatedSubTaskName?: string;
}

export async function generateCostForecasts(project: ProjectWithDetails): Promise<CostForecastItem[]> {
  const subtaskDetails = (project.stages || []).flatMap(stage =>
    (stage.subTasks || []).map(t => ({
      stageName: stage.name,
      stageStatus: stage.status,
      stageDelayDays: stage.delayDays || 0,
      subtaskName: t.name,
      subtaskDescription: t.description || "",
      subtaskStatus: t.status,
      estimatedCost: t.estimatedCost,
      actualCost: t.actualCost,
      plannedStart: t.plannedStartDate,
      plannedEnd: t.plannedEndDate,
      actualStart: t.actualStartDate,
      actualEnd: t.actualEndDate,
    }))
  );

  const prompt = `You are an AI financial advisor for infrastructure and construction projects in the UAE (currency: AED). Analyze this project and identify UPCOMING COSTS that will be triggered or increased due to project delays, timeline extensions, or expiring commitments.

${summarizeProject(project)}

Subtask Details:
${JSON.stringify(subtaskDetails, null, 2)}

Today's date: ${new Date().toISOString().split("T")[0]}

Think about costs like:
- Rental extensions (office, equipment, temporary facilities) if the project is delayed
- Trade license renewals that fall within the project timeline
- Insurance policy renewals or extensions
- Contractor standby charges during delays
- Material price escalation due to delayed procurement
- Permit renewal fees
- Temporary staff/labor extension costs
- Equipment idle charges
- Site security extension costs
- Utility costs for extended project duration
- Bank guarantee extension fees
- Performance bond renewal costs
- Any recurring costs tied to subtasks that will increase if the project is delayed

For each identified cost, provide:
- costType: category (e.g., "Rental Extension", "License Renewal", "Standby Charges", "Insurance", "Permit Renewal", "Equipment Idle", "Material Escalation", "Labor Extension", "Site Costs")
- title: concise title
- description: detailed explanation of why this cost is expected and how it relates to the delay
- estimatedAmount: estimated AED amount
- triggerDate: ISO date string when cost will be triggered (or null if ongoing)
- urgency: "Low"|"Medium"|"High"|"Critical"
- relatedStageName: name of the related stage (if applicable)
- relatedSubTaskName: name of the related subtask (if applicable)

Return a JSON object with key "forecasts" containing an array of cost forecast items. Only include genuinely relevant forecasts based on the project data — do not fabricate. If the project has no delays or cost risks, return an empty array.`;

  const response = await getOpenAI().chat.completions.create({
    model: "gpt-5.2",
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    max_completion_tokens: 3000,
  });

  const parsed = JSON.parse(response.choices[0]?.message?.content || '{"forecasts":[]}');
  return parsed.forecasts || [];
}
