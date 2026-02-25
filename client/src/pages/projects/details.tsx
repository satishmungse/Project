import { useParams, Link } from "wouter";
import { useProject } from "@/hooks/use-projects";
import { RagBadge, StatusBadge, SeverityBadge } from "@/components/ui-badges";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Building2, UserCircle, Calendar, AlertCircle, DollarSign, Clock, FileText } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function ProjectDetails() {
  const params = useParams();
  const id = Number(params.id);
  const { data: project, isLoading } = useProject(id);

  if (isLoading) return <div className="p-8"><Skeleton className="h-[400px] w-full rounded-2xl" /></div>;
  if (!project) return <div className="p-8 text-center text-muted-foreground">Project not found</div>;

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in">
      <Link href="/projects" className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-primary transition-colors">
        <ArrowLeft className="w-4 h-4 mr-2" /> Back to Projects
      </Link>

      <div className="bg-card rounded-3xl border shadow-sm p-6 md:p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-bl-[100px] -z-10" />
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <Badge variant="secondary" className="px-3 py-1 text-sm font-bold bg-primary/10 text-primary hover:bg-primary/20">{project.projectId}</Badge>
              <RagBadge status={project.ragStatus} />
              <StatusBadge status={project.status} />
            </div>
            <h1 className="text-3xl md:text-5xl font-display font-bold text-foreground tracking-tight">{project.name}</h1>
            <p className="text-lg text-muted-foreground max-w-3xl">{project.description || "No description provided."}</p>
          </div>
          
          <div className="bg-background rounded-2xl p-6 border shadow-lg shadow-black/5 text-center min-w-[200px]">
            <p className="text-sm font-bold text-muted-foreground uppercase tracking-widest mb-1">Approved Budget</p>
            <p className="text-3xl font-display font-bold text-foreground">
              AED {(Number(project.approvedBudget)).toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="bg-card border shadow-sm p-1 rounded-xl w-full flex overflow-x-auto justify-start h-auto">
          {["Overview", "Stakeholders", "Stages & SLAs", "Financial Impact", "Alerts"].map(tab => (
            <TabsTrigger 
              key={tab} 
              value={tab.toLowerCase().replace(/ & /g, '-').replace(/ /g, '-')}
              className="rounded-lg px-6 py-2.5 font-medium whitespace-nowrap data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
            >
              {tab}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview" className="mt-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <InfoCard icon={<Building2/>} label="Business Unit" value={project.businessUnit} />
            <InfoCard icon={<FileText/>} label="Project Type" value={project.projectType} />
            <InfoCard icon={<UserCircle/>} label="Sponsor" value={project.sponsor} />
            <InfoCard icon={<UserCircle className="text-primary"/>} label="PMO Owner" value={project.pmoOwner} />
            <InfoCard icon={<Calendar/>} label="Planned Start" value={format(new Date(project.plannedStartDate), 'MMM dd, yyyy')} />
            <InfoCard icon={<Calendar/>} label="Planned End" value={format(new Date(project.plannedEndDate), 'MMM dd, yyyy')} />
            <InfoCard icon={<AlertCircle/>} label="Priority" value={project.priority} />
            <InfoCard icon={<Clock/>} label="Last Updated" value={format(new Date(project.updatedAt || new Date()), 'MMM dd, yyyy')} />
          </div>
        </TabsContent>

        <TabsContent value="stakeholders" className="mt-6">
          <Card className="rounded-2xl shadow-sm border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/50 text-muted-foreground text-sm font-semibold uppercase tracking-wider">
                    <th className="p-4 border-b">Name</th>
                    <th className="p-4 border-b">Role</th>
                    <th className="p-4 border-b">Department</th>
                    <th className="p-4 border-b">Responsibility</th>
                    <th className="p-4 border-b">SLA (Days)</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-sm">
                  {project.stakeholders?.map((ps: any) => (
                    <tr key={ps.id} className="hover:bg-muted/20 transition-colors">
                      <td className="p-4 font-medium">{ps.stakeholder.name}</td>
                      <td className="p-4"><Badge variant="outline">{ps.stakeholder.role}</Badge></td>
                      <td className="p-4">{ps.stakeholder.department}</td>
                      <td className="p-4 text-muted-foreground">{ps.responsibility}</td>
                      <td className="p-4 font-bold">{ps.slaWorkingDays || '-'}</td>
                    </tr>
                  ))}
                  {(!project.stakeholders || project.stakeholders.length === 0) && (
                    <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No stakeholders assigned</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="stages-slas" className="mt-6">
          <div className="space-y-4 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border before:to-transparent">
            {project.stages?.sort((a: any, b: any) => a.sequence - b.sequence).map((stage: any) => (
              <div key={stage.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-background bg-primary text-primary-foreground font-bold shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10">
                  {stage.sequence}
                </div>
                <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] bg-card p-6 rounded-2xl border shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-bold text-lg">{stage.name}</h3>
                    <StatusBadge status={stage.status} />
                  </div>
                  <p className="text-sm text-muted-foreground mb-4">Owner: <span className="font-medium text-foreground">{stage.owner?.name || 'Unassigned'}</span></p>
                  
                  <div className="grid grid-cols-2 gap-4 text-sm mb-4 bg-muted/30 p-3 rounded-xl">
                    <div>
                      <p className="text-muted-foreground text-xs uppercase mb-1">Planned</p>
                      <p className="font-medium">{stage.plannedEndDate ? format(new Date(stage.plannedEndDate), 'MMM dd, yyyy') : 'TBD'}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground text-xs uppercase mb-1">Actual</p>
                      <p className="font-medium">{stage.actualEndDate ? format(new Date(stage.actualEndDate), 'MMM dd, yyyy') : 'TBD'}</p>
                    </div>
                  </div>

                  <div className="flex justify-between items-center border-t pt-4 mt-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">SLA: {stage.slaWorkingDays} days</span>
                    {stage.delayDays > 0 && (
                      <span className="text-sm font-bold text-red-600 bg-red-50 px-2 py-1 rounded-lg">
                        +{stage.delayDays} days delayed
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="financial-impact" className="mt-6">
          <Card className="rounded-2xl shadow-sm border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/50 text-muted-foreground text-sm font-semibold uppercase tracking-wider">
                    <th className="p-4 border-b">Type</th>
                    <th className="p-4 border-b">Description</th>
                    <th className="p-4 border-b">Delay Days</th>
                    <th className="p-4 border-b">Cost/Day</th>
                    <th className="p-4 border-b">Total Cost</th>
                    <th className="p-4 border-b text-center">Recoverable</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-sm">
                  {project.financialImpacts?.map((impact: any) => (
                    <tr key={impact.id} className="hover:bg-muted/20">
                      <td className="p-4 font-bold">{impact.impactType}</td>
                      <td className="p-4 text-muted-foreground">{impact.description}</td>
                      <td className="p-4 text-center">{impact.delayDays || '-'}</td>
                      <td className="p-4">AED {impact.costPerDay ? Number(impact.costPerDay).toLocaleString() : '-'}</td>
                      <td className="p-4 font-bold text-red-600">AED {Number(impact.totalCost).toLocaleString()}</td>
                      <td className="p-4 text-center">
                        <Badge variant={impact.isRecoverable ? "default" : "secondary"}>
                          {impact.isRecoverable ? 'Yes' : 'No'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {(!project.financialImpacts || project.financialImpacts.length === 0) && (
                    <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No financial impacts recorded</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="alerts" className="mt-6">
           <div className="grid gap-4">
            {project.alerts?.map((alert: any) => (
              <div key={alert.id} className={`p-4 rounded-xl border flex items-start gap-4 ${alert.isResolved ? 'bg-muted/30 opacity-70' : 'bg-card shadow-sm'}`}>
                <div className="mt-1">
                  {alert.isResolved ? <div className="w-2 h-2 rounded-full bg-emerald-500" /> : <AlertCircle className="w-5 h-5 text-red-500" />}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1">
                    <SeverityBadge severity={alert.severity} />
                    <span className="text-xs text-muted-foreground font-medium">{format(new Date(alert.createdAt), 'MMM dd, HH:mm')}</span>
                  </div>
                  <p className="font-semibold text-foreground mt-2">{alert.type}</p>
                  <p className="text-sm text-muted-foreground mt-1">{alert.message}</p>
                </div>
                {alert.isResolved && <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">Resolved</Badge>}
              </div>
            ))}
            {(!project.alerts || project.alerts.length === 0) && (
              <div className="p-8 text-center text-muted-foreground bg-accent/20 rounded-2xl border border-dashed">No alerts for this project</div>
            )}
           </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function InfoCard({ icon, label, value }: { icon: React.ReactNode, label: string, value: string }) {
  return (
    <div className="bg-card p-4 rounded-xl border shadow-sm flex items-start gap-3">
      <div className="p-2 bg-muted rounded-lg text-muted-foreground">
        {icon}
      </div>
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
        <p className="font-medium text-foreground">{value}</p>
      </div>
    </div>
  );
}
