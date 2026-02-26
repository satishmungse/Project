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

interface StakeholderSummary {
  stakeholder: Stakeholder;
  projectCount: number;
  projects: { id: number; name: string; projectId: string; ragStatus: string; role: string; slaWorkingDays: number | null; psId: number }[];
  totalSLADays: number;
  delayedProjects: number;
}

function StatsCard({ title, value, subtitle, icon, accentColor = "violet", ...props }: { title: string, value: string | number, subtitle: string, icon: React.ReactNode, accentColor?: string, [key: string]: any }) {
  return (
    <Card className="rounded-xl border border-white/5 bg-card hover:border-white/10 transition-all duration-200 group" {...props}>
      <CardContent className="p-4">
        <div className="flex justify-between items-start">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">{title}</p>
            <p className="text-xl font-display font-bold text-foreground">{value}</p>
          </div>
          <div className="p-2 rounded-lg bg-white/5 group-hover:bg-white/10 transition-colors">
            {icon}
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground mt-2">{subtitle}</p>
      </CardContent>
    </Card>
  );
}

function PriorityBadge({ priority }: { priority: string }) {
  const colors: Record<string, string> = {
    Critical: "bg-red-500/20 text-red-400 border-red-500/30",
    High: "bg-orange-500/20 text-orange-400 border-orange-500/30",
    Medium: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    Low: "bg-slate-500/20 text-slate-400 border-slate-500/30",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${colors[priority] || colors.Medium}`}>
      {priority}
    </span>
  );
}

function ProjectDashboard({ projects, isLoading }: { projects: ProjectWithDetails[]; isLoading: boolean }) {
  if (isLoading) {
    return <Card className="rounded-xl border-white/5"><CardContent className="p-6"><Skeleton className="h-64 w-full" /></CardContent></Card>;
  }

  const sorted = [...projects].sort((a, b) => {
    const ragOrder: Record<string, number> = { Red: 0, Amber: 1, Green: 2 };
    return (ragOrder[a.ragStatus] ?? 2) - (ragOrder[b.ragStatus] ?? 2);
  });

  return (
    <Card className="rounded-xl border border-white/5 bg-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
          <Briefcase className="w-4 h-4 text-violet-400" />
          All Projects Summary
        </CardTitle>
        <CardDescription className="text-xs">{projects.length} projects tracked</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-muted-foreground text-[11px] font-semibold uppercase tracking-wider">
                <th className="p-3 border-b border-white/5">Project</th>
                <th className="p-3 border-b border-white/5">Business Unit</th>
                <th className="p-3 border-b border-white/5 text-center">RAG</th>
                <th className="p-3 border-b border-white/5 text-center">Status</th>
                <th className="p-3 border-b border-white/5 text-center">Priority</th>
                <th className="p-3 border-b border-white/5 text-center">Stages</th>
                <th className="p-3 border-b border-white/5 text-right">Budget (AED)</th>
                <th className="p-3 border-b border-white/5 text-center">Delay</th>
                <th className="p-3 border-b border-white/5 text-right">End Date</th>
                <th className="p-3 border-b border-white/5 w-10"></th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {sorted.map((project) => {
                const totalDelay = project.stages?.reduce((sum: number, s: any) => sum + (s.delayDays || 0), 0) || 0;
                const completedStages = project.stages?.filter((s: any) => s.status === 'Completed').length || 0;
                const totalStages = project.stages?.length || 0;

                return (
                  <tr key={project.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group" data-testid={`row-dashboard-project-${project.id}`}>
                    <td className="p-3">
                      <Link href={`/projects/${project.id}`} className="flex items-center gap-2 group-hover:text-violet-400 transition-colors">
                        <span className="text-[10px] font-bold text-violet-400 bg-violet-500/10 px-1.5 py-0.5 rounded">{project.projectId}</span>
                        <span className="font-medium text-foreground group-hover:text-violet-400 truncate max-w-[200px]" data-testid={`text-project-name-${project.id}`}>{project.name}</span>
                      </Link>
                    </td>
                    <td className="p-3 text-muted-foreground text-xs">{project.businessUnit}</td>
                    <td className="p-3 text-center"><RagBadge status={project.ragStatus} /></td>
                    <td className="p-3 text-center"><StatusBadge status={project.status} /></td>
                    <td className="p-3 text-center"><PriorityBadge priority={project.priority} /></td>
                    <td className="p-3 text-center">
                      <span className="text-foreground font-medium text-xs">{completedStages}/{totalStages}</span>
                    </td>
                    <td className="p-3 text-right font-medium text-foreground text-xs">{Number(project.approvedBudget).toLocaleString()}</td>
                    <td className="p-3 text-center">
                      {totalDelay > 0 ? (
                        <span className="text-xs font-bold text-rose-400">{totalDelay}d</span>
                      ) : (
                        <span className="text-emerald-400 font-medium text-xs">On Track</span>
                      )}
                    </td>
                    <td className="p-3 text-right text-muted-foreground text-xs">{format(new Date(project.plannedEndDate), 'MMM dd, yyyy')}</td>
                    <td className="p-3">
                      <Link href={`/projects/${project.id}`} data-testid={`link-project-detail-${project.id}`}>
                        <ChevronRight className="w-4 h-4 text-muted-foreground/50 group-hover:text-violet-400 transition-colors" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {projects.length === 0 && (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-muted-foreground">
                    <Briefcase className="w-10 h-10 mx-auto mb-3 opacity-20" />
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

function StakeholderDashboard({ projects, stakeholders, isLoading }: { projects: ProjectWithDetails[]; stakeholders: Stakeholder[]; isLoading: boolean }) {
  if (isLoading) {
    return <Card className="rounded-xl border-white/5"><CardContent className="p-6"><Skeleton className="h-64 w-full" /></CardContent></Card>;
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
          psId: ps.id,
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
      <Card className="rounded-xl border border-white/5 bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
            <Users className="w-4 h-4 text-violet-400" />
            Active Stakeholders
          </CardTitle>
          <CardDescription className="text-xs">{activeStakeholders.length} stakeholders assigned to projects</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-muted-foreground text-[11px] font-semibold uppercase tracking-wider">
                  <th className="p-3 border-b border-white/5">Stakeholder</th>
                  <th className="p-3 border-b border-white/5">Type</th>
                  <th className="p-3 border-b border-white/5">Department</th>
                  <th className="p-3 border-b border-white/5 text-center">Projects</th>
                  <th className="p-3 border-b border-white/5 text-center">Delayed</th>
                  <th className="p-3 border-b border-white/5 text-center">SLA Days</th>
                  <th className="p-3 border-b border-white/5">Assigned Projects</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {activeStakeholders.map((entry) => (
                  <tr key={entry.stakeholder.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors" data-testid={`row-dashboard-stakeholder-${entry.stakeholder.id}`}>
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-violet-500/15 text-violet-400 flex items-center justify-center font-bold text-xs flex-shrink-0">
                          {entry.stakeholder.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-foreground text-sm" data-testid={`text-stakeholder-name-${entry.stakeholder.id}`}>{entry.stakeholder.name}</p>
                          <p className="text-[11px] text-muted-foreground">{entry.stakeholder.role}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-3">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${entry.stakeholder.type === 'Internal' ? 'bg-sky-500/15 text-sky-400' : 'bg-amber-500/15 text-amber-400'}`}>
                        {entry.stakeholder.type}
                      </span>
                    </td>
                    <td className="p-3 text-muted-foreground text-xs">{entry.stakeholder.department || '-'}</td>
                    <td className="p-3 text-center font-bold text-foreground">{entry.projectCount}</td>
                    <td className="p-3 text-center">
                      {entry.delayedProjects > 0 ? (
                        <span className="text-xs font-bold text-rose-400">{entry.delayedProjects}</span>
                      ) : (
                        <span className="text-emerald-400 font-medium text-xs">0</span>
                      )}
                    </td>
                    <td className="p-3 text-center font-medium text-foreground">{entry.totalSLADays}</td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1.5">
                        {entry.projects.map((p) => (
                          <Link key={p.psId} href={`/projects/${p.id}`} data-testid={`link-stakeholder-project-${entry.stakeholder.id}-${p.psId}`}>
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-colors hover:ring-1 hover:ring-violet-400/50 ${
                              p.ragStatus === 'Red' ? 'bg-red-500/15 text-red-400' :
                              p.ragStatus === 'Amber' ? 'bg-amber-500/15 text-amber-400' :
                              'bg-emerald-500/15 text-emerald-400'
                            }`}>
                              {p.projectId} — {p.name}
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
                      <Users className="w-10 h-10 mx-auto mb-3 opacity-20" />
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
        <Card className="rounded-xl border border-white/5 border-dashed bg-card/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2 text-muted-foreground">
              <Building2 className="w-4 h-4" />
              Unassigned Stakeholders
            </CardTitle>
            <CardDescription className="text-xs">{inactiveStakeholders.length} stakeholders not assigned to any project</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {inactiveStakeholders.map((entry) => (
                <div key={entry.stakeholder.id} className="flex items-center gap-2 px-3 py-1.5 bg-white/5 rounded-lg text-xs" data-testid={`badge-unassigned-${entry.stakeholder.id}`}>
                  <div className="w-5 h-5 rounded bg-white/10 text-muted-foreground flex items-center justify-center font-bold text-[10px]">
                    {entry.stakeholder.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-foreground/70">{entry.stakeholder.name}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading } = useDashboardStats();
  const { data: projects, isLoading: projectsLoading } = useProjects();
  const { data: stakeholders, isLoading: stakeholdersLoading } = useStakeholders();

  if (isLoading) {
    return (
      <div className="p-8 space-y-6">
        <Skeleton className="h-8 w-48 mb-6" />
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-6">
          <Skeleton className="h-80 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      </div>
    );
  }

  const ragData = [
    { name: "Green", value: stats?.greenProjects || 0, color: "hsl(154, 64%, 45%)" },
    { name: "Amber", value: stats?.amberProjects || 0, color: "hsl(38, 92%, 55%)" },
    { name: "Red", value: stats?.redProjects || 0, color: "hsl(0, 72%, 55%)" },
  ];

  const statusData = [
    { name: "Active", value: stats?.activeProjects || 0 },
    { name: "Delayed", value: stats?.delayedProjects || 0 },
    { name: "Pending", value: (stats?.totalProjects || 0) - ((stats?.activeProjects || 0) + (stats?.delayedProjects || 0)) },
  ];

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-display font-bold text-foreground tracking-tight">Dashboard</h1>
        <p className="text-xs text-muted-foreground">Overview of infrastructure projects, SLA compliance, and financial impacts</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatsCard 
          title="Projects" 
          value={stats?.totalProjects || 0} 
          subtitle={`${stats?.activeProjects || 0} active`}
          icon={<Briefcase className="w-4 h-4 text-violet-400" />} 
        />
        <StatsCard 
          title="Delay Days" 
          value={stats?.totalDelayDays || 0} 
          subtitle={`${stats?.delayedProjects || 0} delayed`}
          icon={<Clock className="w-4 h-4 text-amber-400" />} 
        />
        <StatsCard 
          title="Impact" 
          value={`${(Number(stats?.totalFinancialImpact || 0) / 1000).toFixed(0)}K`} 
          subtitle="AED delay costs"
          icon={<DollarSign className="w-4 h-4 text-rose-400" />} 
        />
        <StatsCard 
          title="Alerts" 
          value={stats?.unresolvedAlerts || 0} 
          subtitle="Unresolved"
          icon={<AlertTriangle className="w-4 h-4 text-orange-400" />} 
        />
        <StatsCard 
          title="Penalties" 
          value={`${(Number(stats?.totalPenaltiesAccrued || 0) / 1000).toFixed(0)}K`} 
          subtitle="AED accrued"
          icon={<DollarSign className="w-4 h-4 text-red-400" />} 
          data-testid="stat-penalties-accrued"
        />
        <StatsCard 
          title="Recovered" 
          value={`${(Number(stats?.totalPenaltiesRecovered || 0) / 1000).toFixed(0)}K`} 
          subtitle="AED from penalties"
          icon={<DollarSign className="w-4 h-4 text-emerald-400" />} 
          data-testid="stat-penalties-recovered"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="rounded-xl border border-white/5 bg-card overflow-visible">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
              <Activity className="w-4 h-4 text-violet-400" />
              RAG Status Distribution
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={ragData}
                  cx="50%"
                  cy="50%"
                  innerRadius={75}
                  outerRadius={100}
                  paddingAngle={4}
                  dataKey="value"
                  stroke="none"
                >
                  {ragData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', background: 'hsl(225, 18%, 14%)', color: '#e2e8f0' }}
                  itemStyle={{ fontWeight: 600, color: '#e2e8f0' }}
                />
                <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ color: '#94a3b8' }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="rounded-xl border border-white/5 bg-card overflow-visible">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
              <Briefcase className="w-4 h-4 text-violet-400" />
              Project Status Overview
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 500, fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip 
                  cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                  contentStyle={{ borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', background: 'hsl(225, 18%, 14%)', color: '#e2e8f0' }}
                />
                <Bar dataKey="value" fill="hsl(258, 60%, 60%)" radius={[6, 6, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {projects && projects.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="rounded-xl border border-white/5 bg-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                Projects at Risk
              </CardTitle>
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
                          <div className="flex items-center justify-between p-3 bg-white/[0.02] rounded-lg hover:bg-white/[0.05] transition-colors cursor-pointer border border-white/5" data-testid={`risk-project-${p.id}`}>
                            <div className="flex items-center gap-3 min-w-0">
                              <RagBadge status={p.ragStatus} />
                              <div className="min-w-0">
                                <p className="font-medium text-sm truncate text-foreground">{p.name}</p>
                                <p className="text-[11px] text-muted-foreground">{p.projectId}</p>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-bold text-rose-400">+{totalDelay}d</p>
                              <p className="text-[11px] text-muted-foreground">{daysToEnd > 0 ? `${daysToEnd}d left` : `${Math.abs(daysToEnd)}d over`}</p>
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

          <Card className="rounded-xl border border-white/5 bg-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                <Users className="w-4 h-4 text-sky-400" />
                Top Delayed Stakeholders
              </CardTitle>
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
                      <div key={i} className="flex items-center justify-between p-3 bg-white/[0.02] rounded-lg border border-white/5" data-testid={`delayed-stakeholder-${i}`}>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-violet-500/15 text-violet-400 flex items-center justify-center font-bold text-xs">
                            {s.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium text-sm text-foreground">{s.name}</p>
                            <p className="text-[11px] text-muted-foreground">{s.role} · {s.stageCount} stage(s)</p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-rose-400 bg-rose-500/10 px-2 py-1 rounded">{s.totalDelay}d</span>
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
        <TabsList className="bg-card border border-white/5 p-1 rounded-lg" data-testid="tabs-dashboard">
          <TabsTrigger value="projects" className="rounded-md px-5 py-2 text-xs font-medium data-[state=active]:bg-violet-500/15 data-[state=active]:text-violet-400 data-[state=active]:shadow-none transition-all" data-testid="tab-dashboard-projects">
            <Briefcase className="w-3.5 h-3.5 mr-1.5" />
            Project-wise
          </TabsTrigger>
          <TabsTrigger value="stakeholders" className="rounded-md px-5 py-2 text-xs font-medium data-[state=active]:bg-violet-500/15 data-[state=active]:text-violet-400 data-[state=active]:shadow-none transition-all" data-testid="tab-dashboard-stakeholders">
            <Users className="w-3.5 h-3.5 mr-1.5" />
            Stakeholder-wise
          </TabsTrigger>
        </TabsList>

        <TabsContent value="projects" className="mt-4">
          <ProjectDashboard projects={projects || []} isLoading={projectsLoading} />
        </TabsContent>
        <TabsContent value="stakeholders" className="mt-4">
          <StakeholderDashboard projects={projects || []} stakeholders={stakeholders || []} isLoading={stakeholdersLoading || projectsLoading} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
