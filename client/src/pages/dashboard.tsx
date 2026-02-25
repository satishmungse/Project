import { useDashboardStats } from "@/hooks/use-dashboard";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, Briefcase, Activity, DollarSign, Clock } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend } from "recharts";

export default function Dashboard() {
  const { data: stats, isLoading } = useDashboardStats();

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
          value={`AED ${stats?.totalFinancialImpact || "0"}`} 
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
    </div>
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
