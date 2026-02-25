import { useDashboardStats } from "@/hooks/use-dashboard";
import { useProjects } from "@/hooks/use-projects";
import { useStakeholders } from "@/hooks/use-stakeholders";
import { RagBadge, StatusBadge } from "@/components/ui-badges";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertTriangle, Briefcase, Activity, DollarSign, Clock, Users, ChevronRight, Building2 } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend } from "recharts";
import { Link } from "wouter";
import { format } from "date-fns";
import type { ProjectWithDetails, Stakeholder } from "@shared/schema";

export default function Dashboard() {
  const { data: stats, isLoading } = useDashboardStats();
  const { data: projects, isLoading: projectsLoading } = useProjects();
  const { data: stakeholders, isLoading: stakeholdersLoading } = useStakeholders();

  if (isLoading) {
    return (
      <div className="p-8 space-y-6">
        <Skeleton className="h-10 w-48 mb-8" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-8">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  const ragData = [
    { name: "Green", value: stats?.greenProjects || 0, color: "hsl(var(--status-success))" },
    { name: "Amber", value: stats?.amberProjects || 0, color: "hsl(var(--status-warning))" },
    { name: "Red", value: stats?.redProjects || 0, color: "hsl(var(--status-danger))" },
  ];

  const statusData = [
    { name: "Active", value: stats?.activeProjects || 0 },
    { name: "Delayed", value: stats?.delayedProjects || 0 },
    { name: "Pending", value: (stats?.totalProjects || 0) - ((stats?.activeProjects || 0) + (stats?.delayedProjects || 0)) },
  ];

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground tracking-tight">PMO Dashboard</h1>
        <p className="text-muted-foreground">Overview of infrastructure projects, SLA compliance, and financial impacts.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatsCard 
          title="Total Projects" 
          value={stats?.totalProjects || 0} 
          subtitle={`${stats?.activeProjects || 0} active`}
          icon={<Briefcase className="w-5 h-5 text-primary" />} 
          className="bg-primary/5 border-primary/20"
        />
        <StatsCard 
          title="Total Delay Days" 
          value={stats?.totalDelayDays || 0} 
          subtitle={`${stats?.delayedProjects || 0} projects delayed`}
          icon={<Clock className="w-5 h-5 text-amber-500" />} 
          className="bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50"
        />
        <StatsCard 
          title="Financial Impact" 
          value={`AED ${Number(stats?.totalFinancialImpact || 0).toLocaleString()}`} 
          subtitle="Cumulative delay costs"
          icon={<DollarSign className="w-5 h-5 text-red-500" />} 
          className="bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900/50"
        />
        <StatsCard 
          title="Action Required" 
          value={stats?.unresolvedAlerts || 0} 
          subtitle="Unresolved alerts"
          icon={<AlertTriangle className="w-5 h-5 text-purple-500" />} 
          className="bg-purple-50 dark:bg-purple-950/20 border-purple-200 dark:border-purple-900/50"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <StatsCard 
          title="Penalties Accrued" 
          value={`AED ${Number(stats?.totalPenaltiesAccrued || 0).toLocaleString()}`} 
          subtitle="Total contractor penalties"
          icon={<DollarSign className="w-5 h-5 text-orange-500" />} 
          className="bg-orange-50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-900/50"
          data-testid="stat-penalties-accrued"
        />
        <StatsCard 
          title="Penalties Recovered" 
          value={`AED ${Number(stats?.totalPenaltiesRecovered || 0).toLocaleString()}`} 
          subtitle="Recovered from contractors"
          icon={<DollarSign className="w-5 h-5 text-emerald-500" />} 
          className="bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50"
          data-testid="stat-penalties-recovered"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="shadow-lg shadow-black/5 rounded-2xl hover-elevate overflow-visible">
          <CardHeader>
            <CardTitle className="font-display flex items-center gap-2">
              <Activity className="w-5 h-5 text-primary" />
              RAG Status Distribution
            </CardTitle>
            <CardDescription>Current health of all infrastructure projects</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={ragData}
                  cx="50%"
                  cy="50%"
                  innerRadius={80}
                  outerRadius={110}
                  paddingAngle={5}
                  dataKey="value"
                  stroke="none"
                >
                  {ragData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)' }}
                  itemStyle={{ fontWeight: 600 }}
                />
                <Legend verticalAlign="bottom" height={36} iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="shadow-lg shadow-black/5 rounded-2xl hover-elevate overflow-visible">
          <CardHeader>
            <CardTitle className="font-display">Project Status Overview</CardTitle>
            <CardDescription>Breakdown by execution state</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 500 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                <Tooltip 
                  cursor={{ fill: 'rgba(0,0,0,0.05)' }}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)' }}
                />
                <Bar dataKey="value" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {projects && projects.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="rounded-2xl shadow-sm border">
            <CardHeader>
              <CardTitle className="font-display flex items-center gap-2 text-base">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                Projects at Risk
              </CardTitle>
              <CardDescription>Active projects with delays approaching deadlines</CardDescription>
            </CardHeader>
            <CardContent>
              {(() => {
                const now = new Date();
                const atRisk = (projects || []).filter((p: ProjectWithDetails) => {
                  if (p.status === 'Completed' || p.status === 'Cancelled') return false;
                  const totalDelay = (p.stages || []).reduce((s: number, st: any) => s + (st.delayDays || 0), 0);
                  return totalDelay > 0;
                }).sort((a: ProjectWithDetails, b: ProjectWithDetails) => {
                  const daysA = new Date(a.plannedEndDate).getTime() - now.getTime();
                  const daysB = new Date(b.plannedEndDate).getTime() - now.getTime();
                  return daysA - daysB;
                }).slice(0, 8);
                
                if (atRisk.length === 0) return <p className="text-sm text-muted-foreground text-center py-4">No at-risk projects</p>;
                return (
                  <div className="space-y-2">
                    {atRisk.map((p: ProjectWithDetails) => {
                      const daysToEnd = Math.ceil((new Date(p.plannedEndDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                      const totalDelay = (p.stages || []).reduce((s: number, st: any) => s + (st.delayDays || 0), 0);
                      return (
                        <Link key={p.id} href={`/projects/${p.id}`}>
                          <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer" data-testid={`risk-project-${p.id}`}>
                            <div className="flex items-center gap-3 min-w-0">
                              <RagBadge status={p.ragStatus} />
                              <div className="min-w-0">
                                <p className="font-medium text-sm truncate">{p.name}</p>
                                <p className="text-xs text-muted-foreground">{p.projectId}</p>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-bold text-red-600">+{totalDelay}d delay</p>
                              <p className="text-xs text-muted-foreground">{daysToEnd > 0 ? `${daysToEnd}d to deadline` : `${Math.abs(daysToEnd)}d overdue`}</p>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                );
              })()}
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm border">
            <CardHeader>
              <CardTitle className="font-display flex items-center gap-2 text-base">
                <Users className="w-4 h-4 text-blue-500" />
                Top Delayed Stakeholders
              </CardTitle>
              <CardDescription>Stakeholders ranked by total delay days across owned stages</CardDescription>
            </CardHeader>
            <CardContent>
              {(() => {
                const stakeholderDelays: Record<string, { name: string; role: string; totalDelay: number; stageCount: number }> = {};
                (projects || []).forEach((p: ProjectWithDetails) => {
                  (p.stages || []).forEach((s: any) => {
                    if (s.owner && (s.delayDays || 0) > 0) {
                      const key = s.owner.id;
                      if (!stakeholderDelays[key]) {
                        stakeholderDelays[key] = { name: s.owner.name, role: s.owner.role, totalDelay: 0, stageCount: 0 };
                      }
                      stakeholderDelays[key].totalDelay += s.delayDays || 0;
                      stakeholderDelays[key].stageCount += 1;
                    }
                  });
                });
                const sorted = Object.values(stakeholderDelays).sort((a, b) => b.totalDelay - a.totalDelay).slice(0, 8);
                if (sorted.length === 0) return <p className="text-sm text-muted-foreground text-center py-4">No delays attributed to stakeholders</p>;
                return (
                  <div className="space-y-2">
                    {sorted.map((s, i) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg" data-testid={`delayed-stakeholder-${i}`}>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                            {s.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium text-sm">{s.name}</p>
                            <p className="text-xs text-muted-foreground">{s.role} - {s.stageCount} stage(s)</p>
                          </div>
                        </div>
                        <Badge variant="destructive" className="text-xs">{s.totalDelay} days</Badge>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="projects" className="w-full">
        <TabsList className="bg-card border shadow-sm p-1 rounded-xl" data-testid="tabs-dashboard">
          <TabsTrigger value="projects" className="rounded-lg px-6 py-2.5 font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all" data-testid="tab-dashboard-projects">
            <Briefcase className="w-4 h-4 mr-2" />
            Project-wise
          </TabsTrigger>
          <TabsTrigger value="stakeholders" className="rounded-lg px-6 py-2.5 font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all" data-testid="tab-dashboard-stakeholders">
            <Users className="w-4 h-4 mr-2" />
            Stakeholder-wise
          </TabsTrigger>
        </TabsList>

        <TabsContent value="projects" className="mt-6">
          <ProjectDashboard projects={projects || []} isLoading={projectsLoading} />
        </TabsContent>
        <TabsContent value="stakeholders" className="mt-6">
          <StakeholderDashboard projects={projects || []} stakeholders={stakeholders || []} isLoading={stakeholdersLoading || projectsLoading} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ProjectDashboard({ projects, isLoading }: { projects: ProjectWithDetails[]; isLoading: boolean }) {
  if (isLoading) {
    return <Card className="rounded-2xl"><CardContent className="p-6"><Skeleton className="h-64 w-full" /></CardContent></Card>;
  }

  const sorted = [...projects].sort((a, b) => {
    const ragOrder: Record<string, number> = { Red: 0, Amber: 1, Green: 2 };
    return (ragOrder[a.ragStatus] ?? 2) - (ragOrder[b.ragStatus] ?? 2);
  });

  return (
    <Card className="rounded-2xl shadow-lg shadow-black/5">
      <CardHeader>
        <CardTitle className="font-display flex items-center gap-2 text-foreground">
          <Briefcase className="w-5 h-5 text-primary" />
          All Projects Summary
        </CardTitle>
        <CardDescription>{projects.length} projects tracked</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/50 text-foreground text-xs font-semibold uppercase tracking-wider">
                <th className="p-3 border-b">Project</th>
                <th className="p-3 border-b">Business Unit</th>
                <th className="p-3 border-b text-center">RAG</th>
                <th className="p-3 border-b text-center">Status</th>
                <th className="p-3 border-b text-center">Priority</th>
                <th className="p-3 border-b text-center">Stages</th>
                <th className="p-3 border-b text-right">Budget (AED)</th>
                <th className="p-3 border-b text-center">Delay Days</th>
                <th className="p-3 border-b text-right">End Date</th>
                <th className="p-3 border-b w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y text-sm">
              {sorted.map((project) => {
                const totalDelay = project.stages?.reduce((sum: number, s: any) => sum + (s.delayDays || 0), 0) || 0;
                const completedStages = project.stages?.filter((s: any) => s.status === 'Completed').length || 0;
                const totalStages = project.stages?.length || 0;

                return (
                  <tr key={project.id} className="hover:bg-muted/30 transition-colors group" data-testid={`row-dashboard-project-${project.id}`}>
                    <td className="p-3">
                      <Link href={`/projects/${project.id}`} className="flex items-center gap-2 group-hover:text-primary transition-colors">
                        <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">{project.projectId}</span>
                        <span className="font-medium text-foreground group-hover:text-primary truncate max-w-[200px]" data-testid={`text-project-name-${project.id}`}>{project.name}</span>
                      </Link>
                    </td>
                    <td className="p-3 text-foreground">{project.businessUnit}</td>
                    <td className="p-3 text-center"><RagBadge status={project.ragStatus} /></td>
                    <td className="p-3 text-center"><StatusBadge status={project.status} /></td>
                    <td className="p-3 text-center">
                      <PriorityBadge priority={project.priority} />
                    </td>
                    <td className="p-3 text-center">
                      <span className="text-foreground font-medium">{completedStages}/{totalStages}</span>
                    </td>
                    <td className="p-3 text-right font-medium text-foreground">{Number(project.approvedBudget).toLocaleString()}</td>
                    <td className="p-3 text-center">
                      {totalDelay > 0 ? (
                        <Badge variant="destructive" className="text-xs">{totalDelay}d</Badge>
                      ) : (
                        <span className="text-emerald-600 font-medium text-xs">On Track</span>
                      )}
                    </td>
                    <td className="p-3 text-right text-foreground">{format(new Date(project.plannedEndDate), 'MMM dd, yyyy')}</td>
                    <td className="p-3">
                      <Link href={`/projects/${project.id}`} data-testid={`link-project-detail-${project.id}`}>
                        <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {projects.length === 0 && (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-muted-foreground">
                    <Briefcase className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="font-medium">No projects yet</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

interface StakeholderSummary {
  stakeholder: Stakeholder;
  projectCount: number;
  projects: { id: number; name: string; projectId: string; ragStatus: string; role: string; slaWorkingDays: number | null }[];
  totalSLADays: number;
  delayedProjects: number;
}

function StakeholderDashboard({ projects, stakeholders, isLoading }: { projects: ProjectWithDetails[]; stakeholders: Stakeholder[]; isLoading: boolean }) {
  if (isLoading) {
    return <Card className="rounded-2xl"><CardContent className="p-6"><Skeleton className="h-64 w-full" /></CardContent></Card>;
  }

  const stakeholderMap = new Map<number, StakeholderSummary>();

  stakeholders.forEach((sh) => {
    stakeholderMap.set(sh.id, {
      stakeholder: sh,
      projectCount: 0,
      projects: [],
      totalSLADays: 0,
      delayedProjects: 0,
    });
  });

  projects.forEach((project) => {
    project.stakeholders?.forEach((ps: any) => {
      const entry = stakeholderMap.get(ps.stakeholderId);
      if (entry) {
        entry.projectCount++;
        entry.projects.push({
          id: project.id,
          name: project.name,
          projectId: project.projectId,
          ragStatus: project.ragStatus,
          role: ps.responsibility || ps.stakeholder?.role || '',
          slaWorkingDays: ps.slaWorkingDays,
        });
        entry.totalSLADays += ps.slaWorkingDays || 0;
        const hasDelay = project.stages?.some((s: any) => s.delayDays > 0);
        if (hasDelay) entry.delayedProjects++;
      }
    });
  });

  const summaries = Array.from(stakeholderMap.values())
    .sort((a, b) => b.projectCount - a.projectCount);

  const activeStakeholders = summaries.filter(s => s.projectCount > 0);
  const inactiveStakeholders = summaries.filter(s => s.projectCount === 0);

  return (
    <div className="space-y-6">
      <Card className="rounded-2xl shadow-lg shadow-black/5">
        <CardHeader>
          <CardTitle className="font-display flex items-center gap-2 text-foreground">
            <Users className="w-5 h-5 text-primary" />
            Active Stakeholders
          </CardTitle>
          <CardDescription>{activeStakeholders.length} stakeholders assigned to projects</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-muted/50 text-foreground text-xs font-semibold uppercase tracking-wider">
                  <th className="p-3 border-b">Stakeholder</th>
                  <th className="p-3 border-b">Type</th>
                  <th className="p-3 border-b">Department</th>
                  <th className="p-3 border-b text-center">Projects</th>
                  <th className="p-3 border-b text-center">Delayed</th>
                  <th className="p-3 border-b text-center">Total SLA Days</th>
                  <th className="p-3 border-b">Assigned Projects</th>
                </tr>
              </thead>
              <tbody className="divide-y text-sm">
                {activeStakeholders.map((entry) => (
                  <tr key={entry.stakeholder.id} className="hover:bg-muted/30 transition-colors" data-testid={`row-dashboard-stakeholder-${entry.stakeholder.id}`}>
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm flex-shrink-0">
                          {entry.stakeholder.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-foreground" data-testid={`text-stakeholder-name-${entry.stakeholder.id}`}>{entry.stakeholder.name}</p>
                          <p className="text-xs text-muted-foreground">{entry.stakeholder.role}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-3">
                      <Badge variant={entry.stakeholder.type === 'Internal' ? 'default' : 'secondary'} className="text-xs">
                        {entry.stakeholder.type}
                      </Badge>
                    </td>
                    <td className="p-3 text-foreground">{entry.stakeholder.department || '-'}</td>
                    <td className="p-3 text-center font-bold text-foreground">{entry.projectCount}</td>
                    <td className="p-3 text-center">
                      {entry.delayedProjects > 0 ? (
                        <Badge variant="destructive" className="text-xs">{entry.delayedProjects}</Badge>
                      ) : (
                        <span className="text-emerald-600 font-medium text-xs">0</span>
                      )}
                    </td>
                    <td className="p-3 text-center font-medium text-foreground">{entry.totalSLADays}</td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1.5">
                        {entry.projects.map((p) => (
                          <Link key={p.id} href={`/projects/${p.id}`} data-testid={`link-stakeholder-project-${entry.stakeholder.id}-${p.id}`}>
                            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium cursor-pointer transition-colors hover:ring-2 hover:ring-primary/50 ${
                              p.ragStatus === 'Red' ? 'bg-red-100 text-red-800' :
                              p.ragStatus === 'Amber' ? 'bg-amber-100 text-amber-800' :
                              'bg-emerald-100 text-emerald-800'
                            }`}>
                              {p.projectId}
                            </span>
                          </Link>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
                {activeStakeholders.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-muted-foreground">
                      <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
                      <p className="font-medium">No stakeholders assigned to projects</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {inactiveStakeholders.length > 0 && (
        <Card className="rounded-2xl shadow-sm border-dashed">
          <CardHeader>
            <CardTitle className="font-display flex items-center gap-2 text-muted-foreground text-base">
              <Building2 className="w-4 h-4" />
              Unassigned Stakeholders
            </CardTitle>
            <CardDescription>{inactiveStakeholders.length} stakeholders not assigned to any project</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {inactiveStakeholders.map((entry) => (
                <div key={entry.stakeholder.id} className="flex items-center gap-2 px-3 py-2 bg-muted/40 rounded-lg text-sm" data-testid={`badge-unassigned-${entry.stakeholder.id}`}>
                  <div className="w-6 h-6 rounded-full bg-muted-foreground/10 text-muted-foreground flex items-center justify-center font-bold text-xs">
                    {entry.stakeholder.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-foreground">{entry.stakeholder.name}</span>
                  <Badge variant="outline" className="text-[10px]">{entry.stakeholder.type}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function PriorityBadge({ priority }: { priority: string }) {
  const colors: Record<string, string> = {
    Critical: "bg-red-100 text-red-800 border-red-200",
    High: "bg-orange-100 text-orange-800 border-orange-200",
    Medium: "bg-blue-100 text-blue-800 border-blue-200",
    Low: "bg-slate-100 text-slate-600 border-slate-200",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${colors[priority] || colors.Medium}`}>
      {priority}
    </span>
  );
}

function StatsCard({ title, value, subtitle, icon, className = "" }: { title: string, value: string | number, subtitle: string, icon: React.ReactNode, className?: string }) {
  return (
    <Card className={`rounded-2xl border transition-all duration-300 hover:shadow-md ${className}`}>
      <CardContent className="p-6">
        <div className="flex justify-between items-start">
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">{title}</p>
            <p className="text-3xl font-display font-bold text-foreground">{value}</p>
          </div>
          <div className="p-3 bg-background/50 rounded-xl backdrop-blur-sm">
            {icon}
          </div>
        </div>
        <p className="text-sm font-medium text-muted-foreground/80 mt-4">{subtitle}</p>
      </CardContent>
    </Card>
  );
}
