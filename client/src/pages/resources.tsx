import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Users2, UserCheck, UserX, ListChecks, Search } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from "recharts";

interface ResourceData {
  name: string;
  role: string;
  type: string;
  department: string;
  email: string;
  totalProjects: number;
  activeProjects: number;
  totalStages: number;
  activeStages: number;
  totalSubTasks: number;
  inProgressTasks: number;
  completedTasks: number;
  overdueTasks: number;
  delayDays: number;
}

export default function Resources() {
  const [typeFilter, setTypeFilter] = useState("All");
  const [overloadedOnly, setOverloadedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: resources = [], isLoading, isError } = useQuery<ResourceData[]>({
    queryKey: ["/api/resource-utilization"],
  });

  const filtered = useMemo(() => {
    let result = [...resources];

    if (typeFilter !== "All") {
      result = result.filter((r) => r.type === typeFilter);
    }

    if (overloadedOnly) {
      result = result.filter((r) => r.activeProjects > 3);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.role.toLowerCase().includes(q) ||
          r.department?.toLowerCase().includes(q)
      );
    }

    result.sort((a, b) => b.inProgressTasks - a.inProgressTasks);

    return result;
  }, [resources, typeFilter, overloadedOnly, searchQuery]);

  const totalResources = resources.length;
  const overloaded = resources.filter((r) => r.activeProjects > 3).length;
  const underUtilized = resources.filter((r) => r.activeProjects <= 1).length;
  const totalActiveTasks = resources.reduce((sum, r) => sum + r.inProgressTasks, 0);

  const top10Chart = useMemo(() => {
    return [...resources]
      .sort((a, b) => b.inProgressTasks - a.inProgressTasks)
      .slice(0, 10)
      .map((r) => ({
        name: r.name.length > 18 ? r.name.slice(0, 18) + "..." : r.name,
        tasks: r.inProgressTasks,
      }));
  }, [resources]);

  function getUtilization(r: ResourceData) {
    return Math.min(100, Math.round((r.inProgressTasks / Math.max(r.totalSubTasks, 1)) * 100));
  }

  function getUtilizationColor(value: number) {
    if (value < 50) return "bg-emerald-500";
    if (value <= 80) return "bg-amber-500";
    return "bg-red-500";
  }

  function getBarColor(value: number) {
    if (value <= 2) return "#22c55e";
    if (value <= 5) return "#f59e0b";
    return "#ef4444";
  }

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div>
          <Skeleton className="h-8 w-64 mb-2" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <Skeleton className="h-4 w-24 mb-2" />
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardContent className="p-4 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="p-8 text-center">
            <Users2 className="w-10 h-10 text-destructive mx-auto mb-3" />
            <p className="text-lg font-medium">Failed to load resource data</p>
            <p className="text-sm text-muted-foreground mt-1">Please try refreshing the page.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground" data-testid="text-page-title">
          Resource Utilization
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Overview of stakeholder workload and task distribution across projects
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-md bg-blue-500/10">
                <Users2 className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Resources</p>
                <p className="text-2xl font-bold text-foreground" data-testid="text-total-resources">
                  {totalResources}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-md bg-red-500/10">
                <UserX className="h-5 w-5 text-red-500" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Overloaded</p>
                <p className="text-2xl font-bold text-foreground" data-testid="text-overloaded">
                  {overloaded}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-md bg-amber-500/10">
                <UserCheck className="h-5 w-5 text-amber-500" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Under-utilized</p>
                <p className="text-2xl font-bold text-foreground" data-testid="text-underutilized">
                  {underUtilized}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-md bg-emerald-500/10">
                <ListChecks className="h-5 w-5 text-emerald-500" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Active Tasks</p>
                <p className="text-2xl font-bold text-foreground" data-testid="text-active-tasks">
                  {totalActiveTasks}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Label className="text-sm text-muted-foreground whitespace-nowrap">Type:</Label>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-full sm:w-36" data-testid="select-type-filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All</SelectItem>
              <SelectItem value="Internal">Internal</SelectItem>
              <SelectItem value="External">External</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="overloaded-toggle"
            checked={overloadedOnly}
            onCheckedChange={setOverloadedOnly}
            data-testid="switch-overloaded-only"
          />
          <Label htmlFor="overloaded-toggle" className="text-sm text-muted-foreground whitespace-nowrap">
            Show overloaded only
          </Label>
        </div>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, role, or department..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search"
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-center">Active Projects</TableHead>
                  <TableHead className="text-center">Active Stages</TableHead>
                  <TableHead className="text-center">Tasks</TableHead>
                  <TableHead className="text-center">Delay Days</TableHead>
                  <TableHead className="w-40">Utilization</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-12">
                      <Users2 className="h-10 w-10 mx-auto mb-3 text-muted-foreground/30" />
                      <p className="text-sm text-muted-foreground">No resources found</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((r, idx) => {
                    const util = getUtilization(r);
                    return (
                      <TableRow key={idx} data-testid={`row-resource-${idx}`}>
                        <TableCell>
                          <div>
                            <p className="font-medium text-foreground text-sm" data-testid={`text-resource-name-${idx}`}>
                              {r.name}
                            </p>
                            {r.department && (
                              <p className="text-xs text-muted-foreground">{r.department}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{r.role}</TableCell>
                        <TableCell>
                          <Badge
                            variant={r.type === "Internal" ? "secondary" : "outline"}
                            className="text-xs"
                            data-testid={`badge-type-${idx}`}
                          >
                            {r.type}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center">
                          <span className={`text-sm font-medium ${r.activeProjects > 3 ? "text-red-500" : "text-foreground"}`}>
                            {r.activeProjects}
                          </span>
                        </TableCell>
                        <TableCell className="text-center text-sm text-foreground">
                          {r.activeStages}
                        </TableCell>
                        <TableCell className="text-center text-sm">
                          <span className="text-foreground">{r.inProgressTasks}</span>
                          <span className="text-muted-foreground"> / {r.totalSubTasks}</span>
                        </TableCell>
                        <TableCell className="text-center">
                          <span className={`text-sm font-medium ${r.delayDays > 0 ? "text-red-500" : "text-muted-foreground"}`}>
                            {r.delayDays}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${getUtilizationColor(util)}`}
                                style={{ width: `${util}%` }}
                              />
                            </div>
                            <span className="text-xs font-medium text-muted-foreground w-8 text-right">
                              {util}%
                            </span>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {top10Chart.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-base font-semibold">Top 10 Stakeholders by Active Tasks</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={top10Chart} layout="vertical" margin={{ left: 0, right: 20, top: 5, bottom: 5 }}>
                  <XAxis type="number" tick={{ fontSize: 12 }} />
                  <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "6px",
                      fontSize: "12px",
                      border: "1px solid hsl(var(--border))",
                      backgroundColor: "hsl(var(--card))",
                      color: "hsl(var(--foreground))",
                    }}
                  />
                  <Bar dataKey="tasks" radius={[0, 4, 4, 0]} maxBarSize={24}>
                    {top10Chart.map((entry, index) => (
                      <Cell key={index} fill={getBarColor(entry.tasks)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
