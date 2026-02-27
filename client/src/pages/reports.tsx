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

function getSlaStatus(percentConsumed: number): { label: string; color: string; rowClass: string } {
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

export default function Reports() {
  const { toast } = useToast();
  const [isGenerating, setIsGenerating] = useState(false);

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
        rows.push({
          projectName: project.name,
          projectId: project.projectId,
          stageName: stage.name,
          slaDays: stage.slaWorkingDays,
          elapsedDays: elapsed,
          percentConsumed: pct,
          status: getSlaStatus(pct),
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
