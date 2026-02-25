import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { Project, ProjectWithDetails } from "@shared/schema";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  Sparkles,
  Shield,
  FileText,
  DollarSign,
  Clock,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Copy,
  CheckCircle2,
  Loader2,
} from "lucide-react";

function RiskScoreGauge({ score, level }: { score: number; level: string }) {
  const getColor = () => {
    if (score <= 25) return "text-emerald-500";
    if (score <= 50) return "text-amber-500";
    if (score <= 75) return "text-orange-500";
    return "text-destructive";
  };

  const getProgressColor = () => {
    if (score <= 25) return "bg-emerald-500";
    if (score <= 50) return "bg-amber-500";
    if (score <= 75) return "bg-orange-500";
    return "bg-destructive";
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative flex items-center justify-center">
        <div className={`text-5xl font-bold ${getColor()}`} data-testid="text-risk-score">
          {score}
        </div>
        <span className="text-lg text-muted-foreground ml-1">/100</span>
      </div>
      <Badge
        variant={score <= 25 ? "secondary" : score <= 75 ? "outline" : "destructive"}
        data-testid="badge-risk-level"
      >
        {level}
      </Badge>
      <div className="w-full max-w-xs">
        <div className="h-3 w-full rounded-full bg-muted overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${getProgressColor()}`}
            style={{ width: `${score}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function MarkdownRenderer({ content }: { content: string }) {
  const lines = content.split("\n");
  return (
    <div className="prose prose-sm dark:prose-invert max-w-none space-y-2" data-testid="text-markdown-content">
      {lines.map((line, i) => {
        if (line.startsWith("# ")) {
          return <h1 key={i} className="text-xl font-bold mt-4 mb-2">{line.slice(2)}</h1>;
        }
        if (line.startsWith("## ")) {
          return <h2 key={i} className="text-lg font-semibold mt-3 mb-1.5">{line.slice(3)}</h2>;
        }
        if (line.startsWith("### ")) {
          return <h3 key={i} className="text-base font-semibold mt-2 mb-1">{line.slice(4)}</h3>;
        }
        if (line.startsWith("**") && line.endsWith("**")) {
          return <p key={i} className="font-semibold">{line.slice(2, -2)}</p>;
        }
        if (line.startsWith("- ") || line.startsWith("* ")) {
          const text = line.slice(2);
          const boldMatch = text.match(/^\*\*(.*?)\*\*(.*)$/);
          if (boldMatch) {
            return (
              <div key={i} className="flex gap-2 ml-4">
                <span className="text-muted-foreground">&#8226;</span>
                <span><strong>{boldMatch[1]}</strong>{boldMatch[2]}</span>
              </div>
            );
          }
          return (
            <div key={i} className="flex gap-2 ml-4">
              <span className="text-muted-foreground">&#8226;</span>
              <span>{text}</span>
            </div>
          );
        }
        if (/^\d+\.\s/.test(line)) {
          const text = line.replace(/^\d+\.\s/, "");
          const boldMatch = text.match(/^\*\*(.*?)\*\*(.*)$/);
          if (boldMatch) {
            return (
              <div key={i} className="flex gap-2 ml-4">
                <span className="text-muted-foreground">{line.match(/^\d+/)?.[0]}.</span>
                <span><strong>{boldMatch[1]}</strong>{boldMatch[2]}</span>
              </div>
            );
          }
          return (
            <div key={i} className="flex gap-2 ml-4">
              <span className="text-muted-foreground">{line.match(/^\d+/)?.[0]}.</span>
              <span>{text}</span>
            </div>
          );
        }
        if (line.trim() === "") return <div key={i} className="h-2" />;
        return <p key={i}>{line}</p>;
      })}
    </div>
  );
}

function ProjectSelector({
  projects,
  value,
  onChange,
  label,
  testId,
}: {
  projects: Project[];
  value: string;
  onChange: (v: string) => void;
  label?: string;
  testId: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="text-sm font-medium text-muted-foreground">{label}</label>}
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger data-testid={testId} className="w-full max-w-sm">
          <SelectValue placeholder="Select a project" />
        </SelectTrigger>
        <SelectContent>
          {projects.map((p) => (
            <SelectItem key={p.id} value={String(p.id)} data-testid={`select-option-project-${p.id}`}>
              {p.projectId} - {p.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function RiskPredictorTab({ projects }: { projects: Project[] }) {
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const { toast } = useToast();

  const mutation = useMutation({
    mutationFn: async (projectId: string) => {
      const res = await apiRequest("POST", `/api/ai/risk-prediction/${projectId}`);
      return res.json();
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-end gap-4 flex-wrap">
        <ProjectSelector
          projects={projects}
          value={selectedProjectId}
          onChange={setSelectedProjectId}
          label="Select Project"
          testId="select-risk-project"
        />
        <Button
          onClick={() => mutation.mutate(selectedProjectId)}
          disabled={!selectedProjectId || mutation.isPending}
          data-testid="button-analyze-risk"
        >
          {mutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Shield className="w-4 h-4 mr-2" />}
          Analyze Risk
        </Button>
      </div>

      {mutation.isPending && (
        <Card>
          <CardContent className="p-6 space-y-4">
            <Skeleton className="h-16 w-32 mx-auto rounded-full" />
            <Skeleton className="h-4 w-3/4 mx-auto" />
            <Skeleton className="h-4 w-1/2 mx-auto" />
            <div className="space-y-2 mt-4">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-5/6" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          </CardContent>
        </Card>
      )}

      {mutation.data && !mutation.isPending && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                Risk Assessment
              </CardTitle>
            </CardHeader>
            <CardContent>
              <RiskScoreGauge score={mutation.data.riskScore} level={mutation.data.riskLevel} />
              <p className="text-sm text-muted-foreground mt-4 text-center" data-testid="text-risk-summary">
                {mutation.data.summary}
              </p>
            </CardContent>
          </Card>

          {mutation.data.factors?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Risk Factors</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {mutation.data.factors.map((f: any, i: number) => (
                    <div key={i} className="flex items-start gap-3 p-3 rounded-md bg-muted/50" data-testid={`card-risk-factor-${i}`}>
                      <AlertTriangle className={`w-4 h-4 mt-0.5 flex-shrink-0 ${
                        f.severity === "Critical" ? "text-destructive" :
                        f.severity === "High" ? "text-orange-500" :
                        f.severity === "Medium" ? "text-amber-500" : "text-emerald-500"
                      }`} />
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm">{f.factor}</span>
                          <Badge variant="outline" className="text-xs">{f.severity}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{f.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {mutation.data.recommendations?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recommendations</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {mutation.data.recommendations.map((r: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm" data-testid={`text-recommendation-${i}`}>
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function ExecutiveSummaryTab({ projects }: { projects: Project[] }) {
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const mutation = useMutation({
    mutationFn: async (projectId?: string) => {
      const body = projectId ? { projectId: Number(projectId) } : {};
      const res = await apiRequest("POST", "/api/ai/executive-summary", body);
      return res.json();
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const handleCopy = async () => {
    if (mutation.data?.summary) {
      await navigator.clipboard.writeText(mutation.data.summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({ title: "Copied to clipboard" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end gap-4 flex-wrap">
        <ProjectSelector
          projects={projects}
          value={selectedProjectId}
          onChange={setSelectedProjectId}
          label="Select Project (optional - leave empty for portfolio summary)"
          testId="select-summary-project"
        />
        <Button
          onClick={() => mutation.mutate(selectedProjectId || undefined)}
          disabled={mutation.isPending}
          data-testid="button-generate-summary"
        >
          {mutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FileText className="w-4 h-4 mr-2" />}
          {selectedProjectId ? "Generate Project Summary" : "Generate Portfolio Summary"}
        </Button>
      </div>

      {mutation.isPending && (
        <Card>
          <CardContent className="p-6 space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className={`h-4 ${i % 3 === 0 ? "w-3/4" : i % 3 === 1 ? "w-full" : "w-5/6"}`} />
            ))}
          </CardContent>
        </Card>
      )}

      {mutation.data && !mutation.isPending && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              Executive Summary
            </CardTitle>
            <Button variant="outline" size="sm" onClick={handleCopy} data-testid="button-copy-summary">
              {copied ? <CheckCircle2 className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </CardHeader>
          <CardContent>
            <MarkdownRenderer content={mutation.data.summary || mutation.data} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function BudgetAnalysisTab({ projects }: { projects: Project[] }) {
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const { toast } = useToast();

  const mutation = useMutation({
    mutationFn: async (projectId: string) => {
      const res = await apiRequest("POST", `/api/ai/budget-analysis/${projectId}`);
      return res.json();
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-AE", { style: "decimal", maximumFractionDigits: 0 }).format(val);
  };

  const getHealthColor = (health: string) => {
    switch (health) {
      case "Healthy": return "text-emerald-500";
      case "At Risk": return "text-amber-500";
      case "Over Budget": return "text-orange-500";
      case "Critical": return "text-destructive";
      default: return "text-muted-foreground";
    }
  };

  const getHealthVariant = (health: string): "secondary" | "outline" | "destructive" => {
    switch (health) {
      case "Healthy": return "secondary";
      case "At Risk": return "outline";
      case "Over Budget":
      case "Critical": return "destructive";
      default: return "outline";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end gap-4 flex-wrap">
        <ProjectSelector
          projects={projects}
          value={selectedProjectId}
          onChange={setSelectedProjectId}
          label="Select Project"
          testId="select-budget-project"
        />
        <Button
          onClick={() => mutation.mutate(selectedProjectId)}
          disabled={!selectedProjectId || mutation.isPending}
          data-testid="button-analyze-budget"
        >
          {mutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <DollarSign className="w-4 h-4 mr-2" />}
          Analyze Budget
        </Button>
      </div>

      {mutation.isPending && (
        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-6 w-32" />
                </div>
              ))}
            </div>
            <Skeleton className="h-4 w-full mt-4" />
            <Skeleton className="h-4 w-3/4" />
          </CardContent>
        </Card>
      )}

      {mutation.data && !mutation.isPending && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="w-5 h-5" />
                Budget Health
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3 mb-6">
                <Badge variant={getHealthVariant(mutation.data.budgetHealth)} className="text-lg px-4 py-1" data-testid="badge-budget-health">
                  {mutation.data.budgetHealth}
                </Badge>
                {mutation.data.costPerformanceIndex && (
                  <span className="text-sm text-muted-foreground" data-testid="text-cpi">
                    CPI: {Number(mutation.data.costPerformanceIndex).toFixed(2)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-md bg-muted/50">
                  <p className="text-xs text-muted-foreground mb-1">Approved Budget</p>
                  <p className="text-lg font-semibold" data-testid="text-approved-budget">
                    AED {formatCurrency(mutation.data.approvedBudget)}
                  </p>
                </div>
                <div className="p-4 rounded-md bg-muted/50">
                  <p className="text-xs text-muted-foreground mb-1">Spent to Date</p>
                  <p className="text-lg font-semibold" data-testid="text-spent-to-date">
                    AED {formatCurrency(mutation.data.spentToDate)}
                  </p>
                </div>
                <div className="p-4 rounded-md bg-muted/50">
                  <p className="text-xs text-muted-foreground mb-1">Variance</p>
                  <p className={`text-lg font-semibold flex items-center gap-1 ${
                    mutation.data.varianceAmount >= 0 ? "text-emerald-500" : "text-destructive"
                  }`} data-testid="text-variance">
                    {mutation.data.varianceAmount >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                    AED {formatCurrency(Math.abs(mutation.data.varianceAmount))} ({Number(mutation.data.variancePercent).toFixed(1)}%)
                  </p>
                </div>
                <div className="p-4 rounded-md bg-muted/50">
                  <p className="text-xs text-muted-foreground mb-1">Projected Final Cost</p>
                  <p className="text-lg font-semibold" data-testid="text-projected-cost">
                    AED {formatCurrency(mutation.data.projectedFinalCost)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Analysis</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm" data-testid="text-budget-analysis">{mutation.data.analysis}</p>
            </CardContent>
          </Card>

          {mutation.data.recommendations?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recommendations</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {mutation.data.recommendations.map((r: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm" data-testid={`text-budget-rec-${i}`}>
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {mutation.data.riskFactors?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Risk Factors</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {mutation.data.riskFactors.map((r: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm" data-testid={`text-budget-risk-${i}`}>
                      <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function SlaForecastTab({ projects }: { projects: Project[] }) {
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const { toast } = useToast();

  const mutation = useMutation({
    mutationFn: async (projectId: string) => {
      const res = await apiRequest("POST", `/api/ai/sla-forecast/${projectId}`);
      return res.json();
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const getLikelihoodVariant = (likelihood: string): "secondary" | "outline" | "destructive" => {
    switch (likelihood) {
      case "Low": return "secondary";
      case "Medium": return "outline";
      case "High":
      case "Very High": return "destructive";
      default: return "outline";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end gap-4 flex-wrap">
        <ProjectSelector
          projects={projects}
          value={selectedProjectId}
          onChange={setSelectedProjectId}
          label="Select Project"
          testId="select-sla-project"
        />
        <Button
          onClick={() => mutation.mutate(selectedProjectId)}
          disabled={!selectedProjectId || mutation.isPending}
          data-testid="button-predict-sla"
        >
          {mutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Clock className="w-4 h-4 mr-2" />}
          Predict SLA
        </Button>
      </div>

      {mutation.isPending && (
        <Card>
          <CardContent className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </CardContent>
        </Card>
      )}

      {mutation.data && !mutation.isPending && (
        <div className="space-y-6">
          {mutation.data.overallAssessment && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5" />
                  Overall SLA Assessment
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm" data-testid="text-sla-assessment">{mutation.data.overallAssessment}</p>
              </CardContent>
            </Card>
          )}

          {mutation.data.stageForecasts?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Stage Forecasts</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Stage</TableHead>
                        <TableHead>SLA Consumed</TableHead>
                        <TableHead>Breach Likelihood</TableHead>
                        <TableHead>Predicted Breach</TableHead>
                        <TableHead>Days Until Breach</TableHead>
                        <TableHead>Recommendation</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {mutation.data.stageForecasts.map((sf: any, i: number) => (
                        <TableRow key={i} data-testid={`row-sla-forecast-${i}`}>
                          <TableCell className="font-medium" data-testid={`text-stage-name-${i}`}>{sf.stageName}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Progress value={Math.min(sf.currentConsumption, 100)} className="w-20 h-2" />
                              <span className="text-xs text-muted-foreground" data-testid={`text-sla-consumed-${i}`}>
                                {Math.round(sf.currentConsumption)}%
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={getLikelihoodVariant(sf.breachLikelihood)} data-testid={`badge-breach-likelihood-${i}`}>
                              {sf.breachLikelihood}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm" data-testid={`text-breach-date-${i}`}>
                            {sf.predictedBreachDate || "N/A"}
                          </TableCell>
                          <TableCell className="text-sm" data-testid={`text-days-until-breach-${i}`}>
                            {sf.daysUntilBreach != null ? `${sf.daysUntilBreach} days` : "N/A"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-xs" data-testid={`text-sla-rec-${i}`}>
                            {sf.recommendation}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function DelayAnalysisTab({ projects }: { projects: Project[] }) {
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [selectedStageId, setSelectedStageId] = useState("");
  const { toast } = useToast();

  const { data: projectDetails } = useQuery<ProjectWithDetails>({
    queryKey: ["/api/projects", selectedProjectId],
    enabled: !!selectedProjectId,
  });

  const delayedStages = projectDetails?.stages?.filter(
    (s) => s.status === "In Progress" || s.status === "Delayed" || (s.delayDays && s.delayDays > 0)
  ) || [];

  const mutation = useMutation({
    mutationFn: async ({ projectId, stageId }: { projectId: string; stageId: string }) => {
      const res = await apiRequest("POST", `/api/ai/delay-analysis/${projectId}/${stageId}`);
      return res.json();
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-end gap-4 flex-wrap">
        <ProjectSelector
          projects={projects}
          value={selectedProjectId}
          onChange={(v) => {
            setSelectedProjectId(v);
            setSelectedStageId("");
          }}
          label="Select Project"
          testId="select-delay-project"
        />
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-muted-foreground">Select Stage</label>
          <Select value={selectedStageId} onValueChange={setSelectedStageId} disabled={!selectedProjectId}>
            <SelectTrigger data-testid="select-delay-stage" className="w-full max-w-sm">
              <SelectValue placeholder={delayedStages.length === 0 ? "No in-progress/delayed stages" : "Select a stage"} />
            </SelectTrigger>
            <SelectContent>
              {delayedStages.map((s) => (
                <SelectItem key={s.id} value={String(s.id)} data-testid={`select-option-stage-${s.id}`}>
                  {s.name} ({s.status}{s.delayDays ? ` - ${s.delayDays}d delay` : ""})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          onClick={() => mutation.mutate({ projectId: selectedProjectId, stageId: selectedStageId })}
          disabled={!selectedProjectId || !selectedStageId || mutation.isPending}
          data-testid="button-analyze-delay"
        >
          {mutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <AlertTriangle className="w-4 h-4 mr-2" />}
          Analyze Delay
        </Button>
      </div>

      {mutation.isPending && (
        <Card>
          <CardContent className="p-6 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className={`h-4 ${i % 2 === 0 ? "w-full" : "w-3/4"}`} />
            ))}
          </CardContent>
        </Card>
      )}

      {mutation.data && !mutation.isPending && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Root Cause
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm" data-testid="text-root-cause">{mutation.data.rootCause}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Impact Assessment</CardTitle>
              <CardDescription>
                Estimated Recovery: <strong data-testid="text-recovery-days">{mutation.data.estimatedRecoveryDays} working days</strong>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm" data-testid="text-impact-assessment">{mutation.data.impactAssessment}</p>
            </CardContent>
          </Card>

          {mutation.data.contributingFactors?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Contributing Factors</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {mutation.data.contributingFactors.map((f: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm" data-testid={`text-contributing-factor-${i}`}>
                      <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {mutation.data.recommendations?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Corrective Actions</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {mutation.data.recommendations.map((r: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm" data-testid={`text-corrective-action-${i}`}>
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {mutation.data.similarPatterns && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Similar Patterns</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground" data-testid="text-similar-patterns">{mutation.data.similarPatterns}</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

export default function AIInsights() {
  const { data: projects = [], isLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="text-page-title">
          <Sparkles className="w-6 h-6 text-primary" />
          AI Insights
        </h1>
        <p className="text-sm text-muted-foreground mt-1" data-testid="text-page-description">
          AI-powered analysis and predictions for your infrastructure projects
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full max-w-lg" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <Tabs defaultValue="risk" className="w-full">
          <TabsList className="w-full justify-start flex-wrap gap-1" data-testid="tabs-ai-insights">
            <TabsTrigger value="risk" data-testid="tab-risk-predictor" className="gap-1.5">
              <Shield className="w-4 h-4" />
              Risk Predictor
            </TabsTrigger>
            <TabsTrigger value="summary" data-testid="tab-executive-summary" className="gap-1.5">
              <FileText className="w-4 h-4" />
              Executive Summary
            </TabsTrigger>
            <TabsTrigger value="budget" data-testid="tab-budget-analysis" className="gap-1.5">
              <DollarSign className="w-4 h-4" />
              Budget Analysis
            </TabsTrigger>
            <TabsTrigger value="sla" data-testid="tab-sla-forecast" className="gap-1.5">
              <Clock className="w-4 h-4" />
              SLA Forecast
            </TabsTrigger>
            <TabsTrigger value="delay" data-testid="tab-delay-analysis" className="gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              Delay Analysis
            </TabsTrigger>
          </TabsList>

          <TabsContent value="risk" className="mt-6">
            <RiskPredictorTab projects={projects} />
          </TabsContent>
          <TabsContent value="summary" className="mt-6">
            <ExecutiveSummaryTab projects={projects} />
          </TabsContent>
          <TabsContent value="budget" className="mt-6">
            <BudgetAnalysisTab projects={projects} />
          </TabsContent>
          <TabsContent value="sla" className="mt-6">
            <SlaForecastTab projects={projects} />
          </TabsContent>
          <TabsContent value="delay" className="mt-6">
            <DelayAnalysisTab projects={projects} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
