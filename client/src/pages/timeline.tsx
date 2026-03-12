import { useState, useMemo, useRef } from "react";
import { useProjects } from "@/hooks/use-projects";
import { Link } from "wouter";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronRight, ChevronDown, Filter, X, GanttChart } from "lucide-react";
import type { ProjectWithDetails, Stage } from "@shared/schema";

function getBarColor(stage: Stage): string {
  if (stage.status === "Completed") return "bg-emerald-500";
  if (stage.status === "In Progress") {
    if ((stage.delayDays ?? 0) > 0) return "bg-amber-500";
    return "bg-blue-500";
  }
  if ((stage.delayDays ?? 0) > 0) return "bg-red-500";
  return "bg-muted-foreground/30";
}

function getBarColorActual(stage: Stage): string {
  if (stage.status === "Completed") return "bg-emerald-400/50";
  if ((stage.delayDays ?? 0) > 0) return "bg-red-400/50";
  return "bg-blue-400/50";
}

function getProjectBarColor(project: ProjectWithDetails): string {
  if (project.status === "Completed") return "bg-emerald-600";
  if (project.ragStatus === "Red") return "bg-red-600";
  if (project.ragStatus === "Amber") return "bg-amber-600";
  return "bg-blue-600";
}

function parseDate(d: string | Date | null | undefined): Date | null {
  if (!d) return null;
  const date = new Date(d);
  return isNaN(date.getTime()) ? null : date;
}

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function endOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

function diffDays(a: Date, b: Date): number {
  return (b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24);
}

function formatMonth(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
}

function generateMonths(start: Date, end: Date): Date[] {
  const months: Date[] = [];
  let current = startOfMonth(start);
  const last = startOfMonth(end);
  while (current <= last) {
    months.push(new Date(current));
    current = addMonths(current, 1);
  }
  return months;
}

export default function Timeline() {
  const { data: projects = [], isLoading } = useProjects();
  const [expandedProjects, setExpandedProjects] = useState<Set<number>>(new Set());
  const [businessUnitFilter, setBusinessUnitFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const scrollRef = useRef<HTMLDivElement>(null);

  const hasFilters = businessUnitFilter !== "all" || priorityFilter !== "all" || statusFilter !== "all";

  const clearFilters = () => {
    setBusinessUnitFilter("all");
    setPriorityFilter("all");
    setStatusFilter("all");
  };

  const filteredProjects = useMemo(() => {
    return (projects as ProjectWithDetails[]).filter((p) => {
      if (businessUnitFilter !== "all" && p.businessUnit !== businessUnitFilter) return false;
      if (priorityFilter !== "all" && p.priority !== priorityFilter) return false;
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      return true;
    });
  }, [projects, businessUnitFilter, priorityFilter, statusFilter]);

  const businessUnits = useMemo(() => {
    const units = new Set((projects as ProjectWithDetails[]).map((p) => p.businessUnit));
    return Array.from(units).sort();
  }, [projects]);

  const { timelineStart, timelineEnd, months, totalDays } = useMemo(() => {
    if (filteredProjects.length === 0) {
      const now = new Date();
      const s = addMonths(now, -1);
      const e = addMonths(now, 6);
      const m = generateMonths(s, e);
      return { timelineStart: startOfMonth(s), timelineEnd: endOfMonth(e), months: m, totalDays: diffDays(startOfMonth(s), endOfMonth(e)) };
    }

    let earliest = new Date();
    let latest = new Date();
    let first = true;

    for (const project of filteredProjects) {
      const dates = [
        parseDate(project.plannedStartDate),
        parseDate(project.plannedEndDate),
        parseDate(project.actualStartDate),
        parseDate(project.actualEndDate),
      ];
      const stages = project.stages || [];
      for (const stage of stages) {
        dates.push(parseDate(stage.plannedStartDate));
        dates.push(parseDate(stage.plannedEndDate));
        dates.push(parseDate(stage.actualStartDate));
        dates.push(parseDate(stage.actualEndDate));
      }
      for (const d of dates) {
        if (!d) continue;
        if (first) { earliest = d; latest = d; first = false; continue; }
        if (d < earliest) earliest = d;
        if (d > latest) latest = d;
      }
    }

    const s = addMonths(earliest, -1);
    const e = addMonths(latest, 1);
    const m = generateMonths(s, e);
    return { timelineStart: startOfMonth(s), timelineEnd: endOfMonth(e), months: m, totalDays: diffDays(startOfMonth(s), endOfMonth(e)) };
  }, [filteredProjects]);

  const todayOffset = useMemo(() => {
    const now = new Date();
    if (now < timelineStart || now > timelineEnd) return null;
    return (diffDays(timelineStart, now) / totalDays) * 100;
  }, [timelineStart, timelineEnd, totalDays]);

  const toggleProject = (id: number) => {
    setExpandedProjects((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const getBarPosition = (start: Date | null, end: Date | null) => {
    if (!start || !end) return null;
    const left = Math.max(0, (diffDays(timelineStart, start) / totalDays) * 100);
    const right = Math.min(100, (diffDays(timelineStart, end) / totalDays) * 100);
    const width = Math.max(0.3, right - left);
    return { left: `${left}%`, width: `${width}%` };
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-4" data-testid="timeline-loading">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-12 w-full" />
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </div>
    );
  }

  const ROW_HEIGHT = "h-10";
  const LABEL_WIDTH = "w-48 min-w-48 sm:w-72 sm:min-w-72";

  return (
    <div className="p-6 space-y-4" data-testid="page-timeline">
      <div className="flex items-center gap-3 flex-wrap">
        <GanttChart className="w-6 h-6 text-muted-foreground" />
        <h1 className="text-xl font-bold text-foreground" data-testid="text-timeline-title">Project Timeline</h1>
      </div>

      <Card className="p-4">
        <div className="flex items-center gap-3 flex-wrap">
          <Filter className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          <Select value={businessUnitFilter} onValueChange={setBusinessUnitFilter}>
            <SelectTrigger className="w-full sm:w-44" data-testid="select-business-unit">
              <SelectValue placeholder="Business Unit" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Business Units</SelectItem>
              {businessUnits.map((bu) => (
                <SelectItem key={bu} value={bu}>{bu}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-full sm:w-36" data-testid="select-priority">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priorities</SelectItem>
              <SelectItem value="Critical">Critical</SelectItem>
              <SelectItem value="High">High</SelectItem>
              <SelectItem value="Medium">Medium</SelectItem>
              <SelectItem value="Low">Low</SelectItem>
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-36" data-testid="select-status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="Pending">Pending</SelectItem>
              <SelectItem value="In Progress">In Progress</SelectItem>
              <SelectItem value="On Hold">On Hold</SelectItem>
              <SelectItem value="Completed">Completed</SelectItem>
              <SelectItem value="Cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} data-testid="button-clear-filters">
              <X className="w-4 h-4 mr-1" />
              Clear
            </Button>
          )}

          <span className="text-sm text-muted-foreground ml-auto" data-testid="text-project-count">
            {filteredProjects.length} project{filteredProjects.length !== 1 ? "s" : ""}
          </span>
        </div>
      </Card>

      {filteredProjects.length === 0 ? (
        <Card className="p-12 text-center">
          <GanttChart className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
          <p className="text-sm text-muted-foreground" data-testid="text-no-projects">No projects match the selected filters</p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="flex overflow-x-auto" ref={scrollRef} style={{ WebkitOverflowScrolling: 'touch' }}>
            <div className={`${LABEL_WIDTH} flex-shrink-0 border-r border-border`}>
              <div className="h-12 flex items-center px-4 border-b border-border bg-muted/30">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Project / Stage</span>
              </div>
              {filteredProjects.map((project) => {
                const isExpanded = expandedProjects.has(project.id);
                const stagesList = project.stages || [];
                return (
                  <div key={project.id}>
                    <div
                      className={`${ROW_HEIGHT} flex items-center gap-2 px-3 border-b border-border/50 hover-elevate cursor-pointer`}
                      onClick={() => toggleProject(project.id)}
                      data-testid={`row-project-${project.id}`}
                    >
                      {stagesList.length > 0 ? (
                        isExpanded ? <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" /> : <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      ) : (
                        <div className="w-4 flex-shrink-0" />
                      )}
                      <Link
                        href={`/projects/${project.id}`}
                        className="text-sm font-medium text-foreground truncate hover:underline"
                        onClick={(e) => e.stopPropagation()}
                        data-testid={`link-project-${project.id}`}
                      >
                        {project.name}
                      </Link>
                    </div>
                    {isExpanded && stagesList
                      .sort((a, b) => a.sequence - b.sequence)
                      .map((stage) => (
                        <div
                          key={stage.id}
                          className={`${ROW_HEIGHT} flex items-center px-3 pl-10 border-b border-border/30`}
                          data-testid={`row-stage-${stage.id}`}
                        >
                          <span className="text-xs text-muted-foreground truncate">{stage.name}</span>
                        </div>
                      ))}
                  </div>
                );
              })}
            </div>

            <div className="flex-1 overflow-x-auto min-w-0">
              <div className="relative" style={{ minWidth: `${Math.max(months.length * 120, 600)}px` }}>
                <div className="h-12 flex border-b border-border bg-muted/30">
                  {months.map((month, idx) => {
                    const monthStart = month;
                    const monthEnd = endOfMonth(month);
                    const left = (diffDays(timelineStart, monthStart) / totalDays) * 100;
                    const width = (diffDays(monthStart, monthEnd) / totalDays) * 100;
                    return (
                      <div
                        key={idx}
                        className="absolute top-0 h-12 flex items-center justify-center border-r border-border/30"
                        style={{ left: `${left}%`, width: `${width}%` }}
                      >
                        <span className="text-[11px] font-medium text-muted-foreground">{formatMonth(month)}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="relative">
                  {todayOffset !== null && (
                    <div
                      className="absolute top-0 bottom-0 w-px bg-red-500 z-10"
                      style={{ left: `${todayOffset}%` }}
                      data-testid="marker-today"
                    >
                      <div className="absolute -top-0 left-1/2 -translate-x-1/2 bg-red-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-b-md whitespace-nowrap">
                        Today
                      </div>
                    </div>
                  )}

                  {months.map((month, idx) => {
                    const monthStart = month;
                    const left = (diffDays(timelineStart, monthStart) / totalDays) * 100;
                    return (
                      <div
                        key={idx}
                        className="absolute top-0 bottom-0 w-px bg-border/20"
                        style={{ left: `${left}%` }}
                      />
                    );
                  })}

                  {filteredProjects.map((project) => {
                    const isExpanded = expandedProjects.has(project.id);
                    const stagesList = project.stages || [];
                    const projectBar = getBarPosition(
                      parseDate(project.plannedStartDate),
                      parseDate(project.plannedEndDate)
                    );

                    return (
                      <div key={project.id}>
                        <div className={`${ROW_HEIGHT} relative border-b border-border/50`}>
                          {projectBar && (
                            <div
                              className={`absolute top-2.5 ${getProjectBarColor(project)} rounded-md opacity-80`}
                              style={{ left: projectBar.left, width: projectBar.width, height: "20px" }}
                              data-testid={`bar-project-${project.id}`}
                            >
                              <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold text-white truncate px-1">
                                {project.percentComplete ?? 0}%
                              </span>
                            </div>
                          )}
                        </div>
                        {isExpanded && stagesList
                          .sort((a, b) => a.sequence - b.sequence)
                          .map((stage) => {
                            const plannedBar = getBarPosition(
                              parseDate(stage.plannedStartDate),
                              parseDate(stage.plannedEndDate)
                            );
                            const actualStart = parseDate(stage.actualStartDate);
                            const actualEnd = parseDate(stage.actualEndDate);
                            const hasActualDiff = actualStart || actualEnd;
                            const actualBar = hasActualDiff
                              ? getBarPosition(
                                  actualStart || parseDate(stage.plannedStartDate),
                                  actualEnd || parseDate(stage.plannedEndDate)
                                )
                              : null;

                            return (
                              <div key={stage.id} className={`${ROW_HEIGHT} relative border-b border-border/30`}>
                                {plannedBar && (
                                  <div
                                    className={`absolute top-3 ${getBarColor(stage)} rounded-sm`}
                                    style={{ left: plannedBar.left, width: plannedBar.width, height: "14px" }}
                                    data-testid={`bar-stage-planned-${stage.id}`}
                                  >
                                    <span className="absolute inset-0 flex items-center justify-center text-[8px] font-medium text-white truncate px-0.5">
                                      {stage.percentComplete ?? 0}%
                                    </span>
                                  </div>
                                )}
                                {actualBar && (
                                  <div
                                    className={`absolute top-1 ${getBarColorActual(stage)} rounded-sm border border-white/20`}
                                    style={{ left: actualBar.left, width: actualBar.width, height: "8px" }}
                                    data-testid={`bar-stage-actual-${stage.id}`}
                                  />
                                )}
                              </div>
                            );
                          })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="px-4 py-3 border-t border-border bg-muted/20 flex items-center gap-4 flex-wrap">
            <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mr-2">Legend:</span>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm bg-emerald-500" />
              <span className="text-[11px] text-muted-foreground">Completed</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm bg-blue-500" />
              <span className="text-[11px] text-muted-foreground">In Progress</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm bg-amber-500" />
              <span className="text-[11px] text-muted-foreground">At Risk</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm bg-red-500" />
              <span className="text-[11px] text-muted-foreground">Breached</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm bg-muted-foreground/30" />
              <span className="text-[11px] text-muted-foreground">Pending</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-2 rounded-sm bg-blue-400/50 border border-white/20" />
              <span className="text-[11px] text-muted-foreground">Actual dates</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-px h-3 bg-red-500" />
              <span className="text-[11px] text-muted-foreground">Today</span>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
