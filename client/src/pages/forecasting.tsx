import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { TrendingUp, Activity, AlertTriangle, Gauge, BarChart3 } from "lucide-react";
import { Link } from "wouter";
import { useState, useMemo } from "react";

interface DelayForecast {
  projectId: number;
  projectName: string;
  stageId: number;
  stageName: string;
  percentComplete: number;
  velocity: number;
  totalPlannedDays: number;
  elapsedDays: number;
  estimatedTotalDays: number;
  estimatedRemainingDays: number;
  slaRemainingDays: number;
  riskLevel: "Low" | "Medium" | "High" | "Critical";
  predictedEndDate: string;
  plannedEndDate: string;
}

const RISK_COLORS: Record<string, string> = {
  Low: "#22c55e",
  Medium: "#f59e0b",
  High: "#ef4444",
  Critical: "#991b1b",
};

const RISK_ORDER: Record<string, number> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
};

function getRiskBadgeClass(risk: string) {
  switch (risk) {
    case "Low":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400";
    case "Medium":
      return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400";
    case "High":
      return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
    case "Critical":
      return "bg-red-200 text-red-900 font-bold dark:bg-red-900/50 dark:text-red-300";
    default:
      return "";
  }
}

export default function Forecasting() {
  const [riskFilter, setRiskFilter] = useState("all");
  const [projectFilter, setProjectFilter] = useState("all");

  const { data: forecasts = [], isLoading, isError } = useQuery<DelayForecast[]>({
    queryKey: ["/api/delay-forecast"],
  });

  const projectOptions = useMemo(() => {
    const unique = new Map<number, string>();
    forecasts.forEach((f) => unique.set(f.projectId, f.projectName));
    return Array.from(unique.entries()).map(([id, name]) => ({ id, name }));
  }, [forecasts]);

  const filtered = useMemo(() => {
    let result = [...forecasts];
    if (riskFilter !== "all") {
      result = result.filter((f) => f.riskLevel === riskFilter);
    }
    if (projectFilter !== "all") {
      result = result.filter((f) => f.projectId === Number(projectFilter));
    }
    return result.sort((a, b) => RISK_ORDER[a.riskLevel] - RISK_ORDER[b.riskLevel]);
  }, [forecasts, riskFilter, projectFilter]);

  const totalActive = forecasts.length;
  const atRisk = forecasts.filter((f) => ["Medium", "High", "Critical"].includes(f.riskLevel)).length;
  const breaches = forecasts.filter((f) => ["High", "Critical"].includes(f.riskLevel)).length;
  const avgVelocity =
    forecasts.length > 0
      ? (forecasts.reduce((sum, f) => sum + f.velocity, 0) / forecasts.length).toFixed(1)
      : "0.0";

  const riskDistribution = useMemo(() => {
    const counts: Record<string, number> = { Low: 0, Medium: 0, High: 0, Critical: 0 };
    forecasts.forEach((f) => {
      counts[f.riskLevel] = (counts[f.riskLevel] || 0) + 1;
    });
    return Object.entries(counts)
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({ name, value, color: RISK_COLORS[name] }));
  }, [forecasts]);

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div>
          <Skeleton className="h-8 w-64 mb-2" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="p-8 text-center">
            <AlertTriangle className="w-10 h-10 text-destructive mx-auto mb-3" />
            <p className="text-lg font-medium">Failed to load forecast data</p>
            <p className="text-sm text-muted-foreground mt-1">Please try refreshing the page.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2" data-testid="text-page-title">
          <TrendingUp className="h-6 w-6 text-primary" />
          Delay Forecasting
        </h1>
        <p className="text-sm text-muted-foreground mt-1" data-testid="text-page-description">
          Predictive analysis of project stage completion based on current velocity
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card data-testid="card-total-stages">
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Active Stages</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-stages">{totalActive}</div>
          </CardContent>
        </Card>
        <Card data-testid="card-at-risk">
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">At Risk</CardTitle>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600" data-testid="text-at-risk">{atRisk}</div>
            <p className="text-xs text-muted-foreground">Medium + High + Critical</p>
          </CardContent>
        </Card>
        <Card data-testid="card-breaches">
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Predicted Breaches</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600" data-testid="text-breaches">{breaches}</div>
            <p className="text-xs text-muted-foreground">High + Critical</p>
          </CardContent>
        </Card>
        <Card data-testid="card-velocity">
          <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Avg Velocity</CardTitle>
            <Gauge className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-avg-velocity">{avgVelocity}%</div>
            <p className="text-xs text-muted-foreground">per working day</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select value={riskFilter} onValueChange={setRiskFilter}>
          <SelectTrigger className="w-full sm:w-[160px]" data-testid="select-risk-filter">
            <SelectValue placeholder="Risk Level" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Risk Levels</SelectItem>
            <SelectItem value="Low">Low</SelectItem>
            <SelectItem value="Medium">Medium</SelectItem>
            <SelectItem value="High">High</SelectItem>
            <SelectItem value="Critical">Critical</SelectItem>
          </SelectContent>
        </Select>
        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger className="w-full sm:w-[200px]" data-testid="select-project-filter">
            <SelectValue placeholder="All Projects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Projects</SelectItem>
            {projectOptions.map((p) => (
              <SelectItem key={p.id} value={String(p.id)}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
              <CardTitle className="text-base font-semibold">Stage Forecast Details</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted-foreground" data-testid="empty-forecasts">
                  <TrendingUp className="h-10 w-10 mb-3 opacity-30" />
                  <p className="text-sm">No forecast data available</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Project</TableHead>
                        <TableHead>Stage</TableHead>
                        <TableHead>% Complete</TableHead>
                        <TableHead>Velocity</TableHead>
                        <TableHead>SLA Days Left</TableHead>
                        <TableHead>Est. Days Left</TableHead>
                        <TableHead>Risk</TableHead>
                        <TableHead>Planned End</TableHead>
                        <TableHead>Predicted End</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map((f, idx) => (
                        <TableRow key={`${f.stageId}-${idx}`} data-testid={`row-forecast-${f.stageId}`}>
                          <TableCell>
                            <Link
                              href={`/projects/${f.projectId}`}
                              className="text-primary hover:underline text-sm font-medium"
                              data-testid={`link-project-${f.projectId}`}
                            >
                              {f.projectName}
                            </Link>
                          </TableCell>
                          <TableCell className="text-sm">{f.stageName}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Progress value={f.percentComplete} className="h-2 w-16" />
                              <span className="text-xs text-muted-foreground">{f.percentComplete}%</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm">{f.velocity.toFixed(1)}%/day</TableCell>
                          <TableCell className="text-sm">{f.slaRemainingDays}</TableCell>
                          <TableCell className="text-sm">{f.estimatedRemainingDays ?? 0}</TableCell>
                          <TableCell>
                            <Badge
                              className={`no-default-hover-elevate no-default-active-elevate ${getRiskBadgeClass(f.riskLevel)}`}
                              data-testid={`badge-risk-${f.stageId}`}
                            >
                              {f.riskLevel}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {f.plannedEndDate ? new Date(f.plannedEndDate).toLocaleDateString() : "—"}
                          </TableCell>
                          <TableCell className="text-sm font-medium">
                            {new Date(f.predictedEndDate).toLocaleDateString()}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
              <CardTitle className="text-base font-semibold">Risk Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              {riskDistribution.length === 0 ? (
                <div className="flex items-center justify-center py-12 text-muted-foreground">
                  <p className="text-sm">No data</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie
                        data={riskDistribution}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={3}
                        dataKey="value"
                        nameKey="name"
                      >
                        {riskDistribution.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: number, name: string) => [`${value} stages`, name]}
                        contentStyle={{
                          borderRadius: "8px",
                          border: "1px solid hsl(var(--border))",
                          backgroundColor: "hsl(var(--card))",
                          color: "hsl(var(--card-foreground))",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex flex-wrap justify-center gap-4" data-testid="legend-risk-distribution">
                    {riskDistribution.map((entry) => (
                      <div key={entry.name} className="flex items-center gap-1.5">
                        <span
                          className="h-3 w-3 rounded-full flex-shrink-0"
                          style={{ backgroundColor: entry.color }}
                        />
                        <span className="text-xs text-muted-foreground">
                          {entry.name} ({entry.value})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
