import { useState } from "react";
import { useParams, Link, useLocation } from "wouter";
import { useProject, useUpdateProject, useDeleteProject } from "@/hooks/use-projects";
import { useStakeholders, useAddProjectStakeholder, useRemoveProjectStakeholder } from "@/hooks/use-stakeholders";
import { useCreateStage, useUpdateStage } from "@/hooks/use-stages";
import { useCreateFinancialImpact } from "@/hooks/use-financial";
import { useAuth } from "@/hooks/use-auth";
import { RagBadge, StatusBadge, SeverityBadge } from "@/components/ui-badges";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Building2, UserCircle, Calendar, AlertCircle, DollarSign, Clock, FileText, Plus, Pencil, Trash2, UserPlus, X, MessageSquare, Send } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { Comment } from "@shared/schema";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";

const editProjectSchema = z.object({
  name: z.string().min(1),
  businessUnit: z.string().min(1),
  projectType: z.string().min(1),
  priority: z.string().min(1),
  sponsor: z.string().min(1),
  pmoOwner: z.string().min(1),
  plannedStartDate: z.string().min(1),
  plannedEndDate: z.string().min(1),
  actualStartDate: z.string().optional(),
  actualEndDate: z.string().optional(),
  approvedBudget: z.coerce.number().min(0),
  status: z.string().min(1),
  ragStatus: z.string().min(1),
  description: z.string().optional(),
});

const addStakeholderSchema = z.object({
  stakeholderId: z.coerce.number().min(1, "Select a stakeholder"),
  responsibility: z.string().min(1, "Responsibility is required"),
  slaWorkingDays: z.coerce.number().optional(),
  escalationLevel: z.coerce.number().optional(),
});

const stageSchema = z.object({
  name: z.string().min(1, "Stage name is required"),
  sequence: z.coerce.number().min(1, "Sequence is required"),
  ownerId: z.coerce.number().optional(),
  slaWorkingDays: z.coerce.number().min(1, "SLA days is required"),
  plannedStartDate: z.string().optional(),
  plannedEndDate: z.string().optional(),
  actualStartDate: z.string().optional(),
  actualEndDate: z.string().optional(),
  status: z.string().min(1),
  delayDays: z.coerce.number().optional(),
  delayReason: z.string().optional(),
  responsibleParty: z.string().optional(),
});

const financialImpactSchema = z.object({
  impactType: z.string().min(1, "Impact type is required"),
  costPerDay: z.string().optional(),
  totalCost: z.string().min(1, "Total cost is required"),
  delayDays: z.coerce.number().optional(),
  description: z.string().optional(),
  isRecoverable: z.boolean().optional(),
});

export default function ProjectDetails() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const id = Number(params.id);
  const { data: project, isLoading } = useProject(id);
  const { data: allStakeholders } = useStakeholders();
  const { toast } = useToast();

  const [editOpen, setEditOpen] = useState(false);
  const [addStakeholderOpen, setAddStakeholderOpen] = useState(false);
  const [addStageOpen, setAddStageOpen] = useState(false);
  const [editStageId, setEditStageId] = useState<number | null>(null);
  const [addFinancialOpen, setAddFinancialOpen] = useState(false);

  const { mutate: updateProject, isPending: isUpdating } = useUpdateProject();
  const { mutate: deleteProject, isPending: isDeleting } = useDeleteProject();
  const { mutate: addProjectStakeholder, isPending: isAddingStakeholder } = useAddProjectStakeholder();
  const { mutate: removeProjectStakeholder } = useRemoveProjectStakeholder();
  const { mutate: createStage, isPending: isCreatingStage } = useCreateStage();
  const { mutate: updateStage, isPending: isUpdatingStage } = useUpdateStage();
  const { mutate: createFinancialImpact, isPending: isCreatingImpact } = useCreateFinancialImpact();

  if (isLoading) return <div className="p-8"><Skeleton className="h-[400px] w-full rounded-2xl" /></div>;
  if (!project) return <div className="p-8 text-center text-muted-foreground">Project not found</div>;

  const toDateStr = (d: any) => d ? new Date(d).toISOString().split('T')[0] : '';

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in">
      <div className="flex items-center justify-between">
        <Link href="/projects" className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-primary transition-colors">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Projects
        </Link>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" data-testid="button-edit-project" onClick={() => setEditOpen(true)}>
            <Pencil className="w-4 h-4 mr-2" /> Edit Project
          </Button>
          <Button variant="destructive" size="sm" data-testid="button-delete-project" disabled={isDeleting}
            onClick={() => {
              if (confirm("Are you sure you want to delete this project?")) {
                deleteProject(id, {
                  onSuccess: () => { toast({ title: "Project deleted" }); setLocation("/projects"); },
                  onError: (err) => toast({ title: "Failed to delete", description: err.message, variant: "destructive" }),
                });
              }
            }}>
            <Trash2 className="w-4 h-4 mr-2" /> Delete
          </Button>
        </div>
      </div>

      <div className="bg-card rounded-3xl border shadow-sm p-6 md:p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-bl-[100px] -z-10" />
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3 flex-wrap">
              <Badge variant="secondary" className="px-3 py-1 text-sm font-bold bg-primary/10 text-primary">{project.projectId}</Badge>
              <RagBadge status={project.ragStatus} />
              <StatusBadge status={project.status} />
              <Badge variant="outline" className="font-medium">{project.priority}</Badge>
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground tracking-tight">{project.name}</h1>
            <p className="text-muted-foreground max-w-3xl">{project.description || "No description provided."}</p>
          </div>
          <div className="bg-background rounded-2xl p-6 border shadow-lg shadow-black/5 text-center min-w-[200px]">
            <p className="text-sm font-bold text-muted-foreground uppercase tracking-widest mb-1">Budget</p>
            <p className="text-2xl font-bold text-foreground">
              AED {Number(project.approvedBudget).toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="bg-card border shadow-sm p-1 rounded-xl w-full flex overflow-x-auto justify-start h-auto">
          {["Overview", "Stakeholders", "Stages & SLAs", "Financial Impact", "Alerts", "Comments"].map(tab => (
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
            <InfoCard icon={<Building2 />} label="Business Unit" value={project.businessUnit} />
            <InfoCard icon={<FileText />} label="Project Type" value={project.projectType} />
            <InfoCard icon={<UserCircle />} label="Sponsor" value={project.sponsor} />
            <InfoCard icon={<UserCircle className="text-primary" />} label="PMO Owner" value={project.pmoOwner} />
            <InfoCard icon={<Calendar />} label="Planned Start" value={format(new Date(project.plannedStartDate), 'MMM dd, yyyy')} />
            <InfoCard icon={<Calendar />} label="Planned End" value={format(new Date(project.plannedEndDate), 'MMM dd, yyyy')} />
            <InfoCard icon={<Calendar className="text-green-500" />} label="Actual Start" value={project.actualStartDate ? format(new Date(project.actualStartDate), 'MMM dd, yyyy') : 'Not started'} />
            <InfoCard icon={<Calendar className="text-green-500" />} label="Actual End" value={project.actualEndDate ? format(new Date(project.actualEndDate), 'MMM dd, yyyy') : 'Ongoing'} />
          </div>
        </TabsContent>

        <TabsContent value="stakeholders" className="mt-6 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold">Project Stakeholders</h2>
            <Dialog open={addStakeholderOpen} onOpenChange={setAddStakeholderOpen}>
              <DialogTrigger asChild>
                <Button size="sm" data-testid="button-add-stakeholder">
                  <UserPlus className="w-4 h-4 mr-2" /> Assign Stakeholder
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg rounded-2xl">
                <DialogHeader><DialogTitle>Assign Stakeholder to Project</DialogTitle></DialogHeader>
                <AddStakeholderForm
                  projectId={id}
                  allStakeholders={allStakeholders || []}
                  onSubmit={(data) => {
                    addProjectStakeholder({ projectId: id, data }, {
                      onSuccess: () => { setAddStakeholderOpen(false); toast({ title: "Stakeholder assigned" }); },
                      onError: (err) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
                    });
                  }}
                  isPending={isAddingStakeholder}
                />
              </DialogContent>
            </Dialog>
          </div>
          <Card className="rounded-2xl shadow-sm border">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/50 text-muted-foreground text-sm font-semibold uppercase tracking-wider">
                    <th className="p-4 border-b">Name</th>
                    <th className="p-4 border-b">Role</th>
                    <th className="p-4 border-b">Type</th>
                    <th className="p-4 border-b">Responsibility</th>
                    <th className="p-4 border-b">SLA (Days)</th>
                    <th className="p-4 border-b">Escalation</th>
                    <th className="p-4 border-b w-16"></th>
                  </tr>
                </thead>
                <tbody className="divide-y text-sm">
                  {project.stakeholders?.map((ps: any) => (
                    <tr key={ps.id} className="hover:bg-muted/20 transition-colors">
                      <td className="p-4 font-medium">{ps.stakeholder?.name}</td>
                      <td className="p-4"><Badge variant="outline">{ps.stakeholder?.role}</Badge></td>
                      <td className="p-4">
                        <Badge variant={ps.stakeholder?.type === 'Internal' ? 'default' : 'secondary'} className="text-xs">
                          {ps.stakeholder?.type}
                        </Badge>
                      </td>
                      <td className="p-4 text-muted-foreground max-w-xs truncate">{ps.responsibility}</td>
                      <td className="p-4 font-bold">{ps.slaWorkingDays || '-'}</td>
                      <td className="p-4">Level {ps.escalationLevel || 1}</td>
                      <td className="p-4">
                        <Button variant="ghost" size="icon" data-testid={`button-remove-stakeholder-${ps.stakeholderId}`}
                          onClick={() => {
                            if (confirm("Remove this stakeholder from the project?")) {
                              removeProjectStakeholder({ projectId: id, stakeholderId: ps.stakeholderId });
                            }
                          }}>
                          <X className="w-4 h-4 text-destructive" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {(!project.stakeholders || project.stakeholders.length === 0) && (
                    <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">No stakeholders assigned. Click "Assign Stakeholder" to add.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="stages-slas" className="mt-6 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold">Project Stages & SLA Tracking</h2>
            <Dialog open={addStageOpen} onOpenChange={setAddStageOpen}>
              <DialogTrigger asChild>
                <Button size="sm" data-testid="button-add-stage">
                  <Plus className="w-4 h-4 mr-2" /> Add Stage
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl">
                <DialogHeader><DialogTitle>Add New Stage</DialogTitle></DialogHeader>
                <StageForm
                  allStakeholders={allStakeholders || []}
                  nextSequence={(project.stages?.length || 0) + 1}
                  onSubmit={(data) => {
                    createStage({ projectId: id, data: {
                      ...data,
                      plannedStartDate: data.plannedStartDate ? new Date(data.plannedStartDate) : undefined,
                      plannedEndDate: data.plannedEndDate ? new Date(data.plannedEndDate) : undefined,
                      actualStartDate: data.actualStartDate ? new Date(data.actualStartDate) : undefined,
                      actualEndDate: data.actualEndDate ? new Date(data.actualEndDate) : undefined,
                      ownerId: data.ownerId || undefined,
                    } as any }, {
                      onSuccess: () => { setAddStageOpen(false); toast({ title: "Stage added" }); },
                      onError: (err) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
                    });
                  }}
                  isPending={isCreatingStage}
                />
              </DialogContent>
            </Dialog>
          </div>

          <div className="space-y-4">
            {project.stages?.sort((a: any, b: any) => a.sequence - b.sequence).map((stage: any) => (
              <Card key={stage.id} className="rounded-2xl shadow-sm border">
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2 flex-wrap">
                        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary text-primary-foreground font-bold text-sm shrink-0">
                          {stage.sequence}
                        </div>
                        <h3 className="font-bold text-lg">{stage.name}</h3>
                        <StatusBadge status={stage.status} />
                        {stage.delayDays > 0 && (
                          <Badge variant="destructive" className="text-xs">+{stage.delayDays} days delayed</Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">
                        Owner: <span className="font-medium text-foreground">{stage.owner?.name || 'Unassigned'}</span>
                        {' | '}SLA: <span className="font-medium text-foreground">{stage.slaWorkingDays} working days</span>
                      </p>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm bg-muted/30 p-3 rounded-xl">
                        <div>
                          <p className="text-muted-foreground text-xs uppercase mb-1">Planned Start</p>
                          <p className="font-medium">{stage.plannedStartDate ? format(new Date(stage.plannedStartDate), 'MMM dd, yyyy') : 'TBD'}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground text-xs uppercase mb-1">Planned End</p>
                          <p className="font-medium">{stage.plannedEndDate ? format(new Date(stage.plannedEndDate), 'MMM dd, yyyy') : 'TBD'}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground text-xs uppercase mb-1">Actual Start</p>
                          <p className="font-medium">{stage.actualStartDate ? format(new Date(stage.actualStartDate), 'MMM dd, yyyy') : 'Not started'}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground text-xs uppercase mb-1">Actual End</p>
                          <p className="font-medium">{stage.actualEndDate ? format(new Date(stage.actualEndDate), 'MMM dd, yyyy') : 'Ongoing'}</p>
                        </div>
                      </div>

                      {stage.delayReason && (
                        <div className="mt-3 p-3 bg-red-50 dark:bg-red-950/20 rounded-xl border border-red-200 dark:border-red-900/50">
                          <p className="text-xs font-semibold text-red-600 uppercase mb-1">Delay Reason</p>
                          <p className="text-sm text-red-800 dark:text-red-300">{stage.delayReason}</p>
                          {stage.responsibleParty && (
                            <p className="text-xs text-red-600 mt-1">Responsible: <span className="font-bold">{stage.responsibleParty}</span></p>
                          )}
                        </div>
                      )}
                    </div>

                    <Dialog open={editStageId === stage.id} onOpenChange={(open) => setEditStageId(open ? stage.id : null)}>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm" data-testid={`button-edit-stage-${stage.id}`}>
                          <Pencil className="w-4 h-4 mr-2" /> Update
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl">
                        <DialogHeader><DialogTitle>Update Stage: {stage.name}</DialogTitle></DialogHeader>
                        <StageForm
                          allStakeholders={allStakeholders || []}
                          nextSequence={stage.sequence}
                          defaultValues={{
                            name: stage.name,
                            sequence: stage.sequence,
                            ownerId: stage.ownerId || undefined,
                            slaWorkingDays: stage.slaWorkingDays,
                            plannedStartDate: toDateStr(stage.plannedStartDate),
                            plannedEndDate: toDateStr(stage.plannedEndDate),
                            actualStartDate: toDateStr(stage.actualStartDate),
                            actualEndDate: toDateStr(stage.actualEndDate),
                            status: stage.status,
                            delayDays: stage.delayDays || 0,
                            delayReason: stage.delayReason || '',
                            responsibleParty: stage.responsibleParty || '',
                          }}
                          onSubmit={(data) => {
                            updateStage({ id: stage.id, projectId: id, updates: {
                              ...data,
                              plannedStartDate: data.plannedStartDate ? new Date(data.plannedStartDate) : undefined,
                              plannedEndDate: data.plannedEndDate ? new Date(data.plannedEndDate) : undefined,
                              actualStartDate: data.actualStartDate ? new Date(data.actualStartDate) : undefined,
                              actualEndDate: data.actualEndDate ? new Date(data.actualEndDate) : undefined,
                              ownerId: data.ownerId || undefined,
                            } as any }, {
                              onSuccess: () => { setEditStageId(null); toast({ title: "Stage updated" }); },
                              onError: (err) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
                            });
                          }}
                          isPending={isUpdatingStage}
                          isEdit
                        />
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardContent>
              </Card>
            ))}
            {(!project.stages || project.stages.length === 0) && (
              <div className="p-8 text-center text-muted-foreground bg-accent/20 rounded-2xl border border-dashed">
                No stages defined. Click "Add Stage" to set up project stages.
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="financial-impact" className="mt-6 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold">Financial Impact Records</h2>
            <Dialog open={addFinancialOpen} onOpenChange={setAddFinancialOpen}>
              <DialogTrigger asChild>
                <Button size="sm" data-testid="button-add-financial">
                  <DollarSign className="w-4 h-4 mr-2" /> Record Impact
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg rounded-2xl">
                <DialogHeader><DialogTitle>Record Financial Impact</DialogTitle></DialogHeader>
                <FinancialImpactForm
                  onSubmit={(data) => {
                    createFinancialImpact({ projectId: id, data: { ...data, totalCost: data.totalCost, costPerDay: data.costPerDay || undefined } }, {
                      onSuccess: () => { setAddFinancialOpen(false); toast({ title: "Financial impact recorded" }); },
                      onError: (err) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
                    });
                  }}
                  isPending={isCreatingImpact}
                />
              </DialogContent>
            </Dialog>
          </div>

          <Card className="rounded-2xl shadow-sm border">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/50 text-muted-foreground text-sm font-semibold uppercase tracking-wider">
                    <th className="p-4 border-b">Type</th>
                    <th className="p-4 border-b">Description</th>
                    <th className="p-4 border-b">Delay Days</th>
                    <th className="p-4 border-b">Cost/Day (AED)</th>
                    <th className="p-4 border-b">Total Cost (AED)</th>
                    <th className="p-4 border-b text-center">Recoverable</th>
                  </tr>
                </thead>
                <tbody className="divide-y text-sm">
                  {project.financialImpacts?.map((impact: any) => (
                    <tr key={impact.id} className="hover:bg-muted/20">
                      <td className="p-4 font-bold">{impact.impactType}</td>
                      <td className="p-4 text-muted-foreground max-w-xs">{impact.description || '-'}</td>
                      <td className="p-4 text-center">{impact.delayDays || '-'}</td>
                      <td className="p-4">{impact.costPerDay ? Number(impact.costPerDay).toLocaleString() : '-'}</td>
                      <td className="p-4 font-bold text-red-600">AED {Number(impact.totalCost).toLocaleString()}</td>
                      <td className="p-4 text-center">
                        <Badge variant={impact.isRecoverable ? "default" : "secondary"}>
                          {impact.isRecoverable ? 'Yes' : 'No'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {(!project.financialImpacts || project.financialImpacts.length === 0) && (
                    <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No financial impacts recorded. Click "Record Impact" to add.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
          {project.financialImpacts && project.financialImpacts.length > 0 && (
            <div className="bg-card rounded-2xl border p-6 flex justify-between items-center">
              <span className="font-bold text-lg">Total Financial Impact</span>
              <span className="text-2xl font-bold text-red-600">
                AED {project.financialImpacts.reduce((sum: number, i: any) => sum + Number(i.totalCost || 0), 0).toLocaleString()}
              </span>
            </div>
          )}
        </TabsContent>

        <TabsContent value="alerts" className="mt-6">
          <div className="grid gap-4">
            {project.alerts?.map((alert: any) => (
              <div key={alert.id} className={`p-4 rounded-xl border flex items-start gap-4 ${alert.isResolved ? 'bg-muted/30 opacity-70' : 'bg-card shadow-sm'}`}>
                <div className="mt-1">
                  {alert.isResolved ? <div className="w-2 h-2 rounded-full bg-emerald-500" /> : <AlertCircle className="w-5 h-5 text-red-500" />}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1 flex-wrap">
                    <SeverityBadge severity={alert.severity} />
                    <span className="text-xs text-muted-foreground font-medium">{format(new Date(alert.createdAt), 'MMM dd, HH:mm')}</span>
                  </div>
                  <p className="font-semibold text-foreground mt-2">{alert.type}</p>
                  <p className="text-sm text-muted-foreground mt-1">{alert.message}</p>
                </div>
                {alert.isResolved && <Badge variant="outline" className="bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800">Resolved</Badge>}
              </div>
            ))}
            {(!project.alerts || project.alerts.length === 0) && (
              <div className="p-8 text-center text-muted-foreground bg-accent/20 rounded-2xl border border-dashed">No alerts for this project</div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="comments" className="mt-6">
          <CommentsSection projectId={id} />
        </TabsContent>
      </Tabs>

      <EditProjectDialog
        project={project}
        open={editOpen}
        onOpenChange={setEditOpen}
        onSubmit={(data) => {
          const updates: any = {
            ...data,
            plannedStartDate: data.plannedStartDate ? new Date(data.plannedStartDate) : undefined,
            plannedEndDate: data.plannedEndDate ? new Date(data.plannedEndDate) : undefined,
            actualStartDate: data.actualStartDate ? new Date(data.actualStartDate) : null,
            actualEndDate: data.actualEndDate ? new Date(data.actualEndDate) : null,
            approvedBudget: String(data.approvedBudget),
          };
          updateProject({ id, updates }, {
            onSuccess: () => { setEditOpen(false); toast({ title: "Project updated" }); },
            onError: (err) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
          });
        }}
        isPending={isUpdating}
      />
    </div>
  );
}

function EditProjectDialog({ project, open, onOpenChange, onSubmit, isPending }: any) {
  const toDateStr = (d: any) => d ? new Date(d).toISOString().split('T')[0] : '';
  const form = useForm<z.infer<typeof editProjectSchema>>({
    resolver: zodResolver(editProjectSchema),
    defaultValues: {
      name: project.name,
      businessUnit: project.businessUnit,
      projectType: project.projectType,
      priority: project.priority,
      sponsor: project.sponsor,
      pmoOwner: project.pmoOwner,
      plannedStartDate: toDateStr(project.plannedStartDate),
      plannedEndDate: toDateStr(project.plannedEndDate),
      actualStartDate: toDateStr(project.actualStartDate),
      actualEndDate: toDateStr(project.actualEndDate),
      approvedBudget: Number(project.approvedBudget),
      status: project.status,
      ragStatus: project.ragStatus,
      description: project.description || '',
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl">
        <DialogHeader><DialogTitle className="text-2xl font-bold">Edit Project</DialogTitle></DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem><FormLabel>Project Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="businessUnit" render={({ field }) => (
                <FormItem><FormLabel>Business Unit</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="projectType" render={({ field }) => (
                <FormItem><FormLabel>Project Type</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="priority" render={({ field }) => (
                <FormItem><FormLabel>Priority</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="Critical">Critical</SelectItem>
                      <SelectItem value="High">High</SelectItem>
                      <SelectItem value="Medium">Medium</SelectItem>
                      <SelectItem value="Low">Low</SelectItem>
                    </SelectContent>
                  </Select><FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="sponsor" render={({ field }) => (
                <FormItem><FormLabel>Sponsor</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="pmoOwner" render={({ field }) => (
                <FormItem><FormLabel>PMO Owner</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="status" render={({ field }) => (
                <FormItem><FormLabel>Status</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="Pending">Pending</SelectItem>
                      <SelectItem value="In Progress">In Progress</SelectItem>
                      <SelectItem value="On Hold">On Hold</SelectItem>
                      <SelectItem value="Completed">Completed</SelectItem>
                      <SelectItem value="Cancelled">Cancelled</SelectItem>
                    </SelectContent>
                  </Select><FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="ragStatus" render={({ field }) => (
                <FormItem><FormLabel>RAG Status</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="Green">Green - On Track</SelectItem>
                      <SelectItem value="Amber">Amber - At Risk</SelectItem>
                      <SelectItem value="Red">Red - Critical</SelectItem>
                    </SelectContent>
                  </Select><FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="plannedStartDate" render={({ field }) => (
                <FormItem><FormLabel>Planned Start</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="plannedEndDate" render={({ field }) => (
                <FormItem><FormLabel>Planned End</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="actualStartDate" render={({ field }) => (
                <FormItem><FormLabel>Actual Start</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="actualEndDate" render={({ field }) => (
                <FormItem><FormLabel>Actual End</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="approvedBudget" render={({ field }) => (
                <FormItem><FormLabel>Budget (AED)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
            </div>
            <FormField control={form.control} name="description" render={({ field }) => (
              <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea className="min-h-[80px]" {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <Button type="submit" className="w-full" disabled={isPending} data-testid="button-save-project">
              {isPending ? "Saving..." : "Save Changes"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function AddStakeholderForm({ projectId, allStakeholders, onSubmit, isPending }: any) {
  const form = useForm<z.infer<typeof addStakeholderSchema>>({
    resolver: zodResolver(addStakeholderSchema),
    defaultValues: { escalationLevel: 1 },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-2">
        <FormField control={form.control} name="stakeholderId" render={({ field }) => (
          <FormItem><FormLabel>Stakeholder</FormLabel>
            <Select onValueChange={(v) => field.onChange(Number(v))} value={field.value ? String(field.value) : undefined}>
              <FormControl><SelectTrigger><SelectValue placeholder="Select stakeholder..." /></SelectTrigger></FormControl>
              <SelectContent>
                {allStakeholders.map((s: any) => (
                  <SelectItem key={s.id} value={String(s.id)}>{s.name} - {s.role} ({s.type})</SelectItem>
                ))}
              </SelectContent>
            </Select><FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="responsibility" render={({ field }) => (
          <FormItem><FormLabel>Responsibility</FormLabel><FormControl><Textarea placeholder="Describe their responsibility on this project..." {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <div className="grid grid-cols-2 gap-4">
          <FormField control={form.control} name="slaWorkingDays" render={({ field }) => (
            <FormItem><FormLabel>SLA (Working Days)</FormLabel><FormControl><Input type="number" placeholder="e.g. 10" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="escalationLevel" render={({ field }) => (
            <FormItem><FormLabel>Escalation Level</FormLabel>
              <Select onValueChange={(v) => field.onChange(Number(v))} defaultValue={String(field.value || 1)}>
                <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                <SelectContent>
                  <SelectItem value="1">Level 1 - Task Owner</SelectItem>
                  <SelectItem value="2">Level 2 - Functional Head</SelectItem>
                  <SelectItem value="3">Level 3 - PMO Head</SelectItem>
                  <SelectItem value="4">Level 4 - Executive Sponsor</SelectItem>
                </SelectContent>
              </Select><FormMessage />
            </FormItem>
          )} />
        </div>
        <Button type="submit" className="w-full" disabled={isPending} data-testid="button-save-stakeholder-assignment">
          {isPending ? "Assigning..." : "Assign Stakeholder"}
        </Button>
      </form>
    </Form>
  );
}

function StageForm({ allStakeholders, nextSequence, onSubmit, isPending, isEdit, defaultValues }: any) {
  const form = useForm<z.infer<typeof stageSchema>>({
    resolver: zodResolver(stageSchema),
    defaultValues: defaultValues || {
      sequence: nextSequence,
      status: "Pending",
      delayDays: 0,
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-2">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField control={form.control} name="name" render={({ field }) => (
            <FormItem><FormLabel>Stage Name</FormLabel><FormControl><Input placeholder="e.g. Procurement & Contracting" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="sequence" render={({ field }) => (
            <FormItem><FormLabel>Sequence</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="ownerId" render={({ field }) => (
            <FormItem><FormLabel>Stage Owner</FormLabel>
              <Select onValueChange={(v) => field.onChange(Number(v))} value={field.value ? String(field.value) : undefined}>
                <FormControl><SelectTrigger><SelectValue placeholder="Select owner..." /></SelectTrigger></FormControl>
                <SelectContent>
                  {allStakeholders.map((s: any) => (
                    <SelectItem key={s.id} value={String(s.id)}>{s.name} ({s.role})</SelectItem>
                  ))}
                </SelectContent>
              </Select><FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="slaWorkingDays" render={({ field }) => (
            <FormItem><FormLabel>SLA (Working Days)</FormLabel><FormControl><Input type="number" placeholder="e.g. 15" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="status" render={({ field }) => (
            <FormItem><FormLabel>Status</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                <SelectContent>
                  <SelectItem value="Pending">Pending</SelectItem>
                  <SelectItem value="In Progress">In Progress</SelectItem>
                  <SelectItem value="Completed">Completed</SelectItem>
                  <SelectItem value="Delayed">Delayed</SelectItem>
                </SelectContent>
              </Select><FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="delayDays" render={({ field }) => (
            <FormItem><FormLabel>Delay Days</FormLabel><FormControl><Input type="number" placeholder="0" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="plannedStartDate" render={({ field }) => (
            <FormItem><FormLabel>Planned Start</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="plannedEndDate" render={({ field }) => (
            <FormItem><FormLabel>Planned End</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="actualStartDate" render={({ field }) => (
            <FormItem><FormLabel>Actual Start</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="actualEndDate" render={({ field }) => (
            <FormItem><FormLabel>Actual End</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
        </div>
        <FormField control={form.control} name="delayReason" render={({ field }) => (
          <FormItem><FormLabel>Delay Reason (if applicable)</FormLabel><FormControl><Textarea placeholder="Explain the reason for delay..." {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="responsibleParty" render={({ field }) => (
          <FormItem><FormLabel>Responsible Party for Delay</FormLabel><FormControl><Input placeholder="e.g. Procurement, Contractor, IT" {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <Button type="submit" className="w-full" disabled={isPending} data-testid="button-save-stage">
          {isPending ? "Saving..." : (isEdit ? "Update Stage" : "Add Stage")}
        </Button>
      </form>
    </Form>
  );
}

function FinancialImpactForm({ onSubmit, isPending }: any) {
  const form = useForm<z.infer<typeof financialImpactSchema>>({
    resolver: zodResolver(financialImpactSchema),
    defaultValues: { isRecoverable: false },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-2">
        <FormField control={form.control} name="impactType" render={({ field }) => (
          <FormItem><FormLabel>Impact Type</FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl><SelectTrigger><SelectValue placeholder="Select type..." /></SelectTrigger></FormControl>
              <SelectContent>
                <SelectItem value="Contractor Standby Cost">Contractor Standby Cost</SelectItem>
                <SelectItem value="Rental Extension">Rental / Lease Extension</SelectItem>
                <SelectItem value="Lost Revenue">Lost Revenue / Opportunity Cost</SelectItem>
                <SelectItem value="Authority Penalties">Penalties to Authorities</SelectItem>
                <SelectItem value="Internal Resource Cost">Internal Resource Cost</SelectItem>
                <SelectItem value="Liquidated Damages">Liquidated Damages (LD)</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select><FormMessage />
          </FormItem>
        )} />
        <div className="grid grid-cols-2 gap-4">
          <FormField control={form.control} name="costPerDay" render={({ field }) => (
            <FormItem><FormLabel>Cost Per Day (AED)</FormLabel><FormControl><Input type="number" step="0.01" placeholder="e.g. 5000" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="delayDays" render={({ field }) => (
            <FormItem><FormLabel>Delay Days</FormLabel><FormControl><Input type="number" placeholder="e.g. 5" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
        </div>
        <FormField control={form.control} name="totalCost" render={({ field }) => (
          <FormItem><FormLabel>Total Cost (AED)</FormLabel><FormControl><Input type="number" step="0.01" placeholder="Total financial impact" {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="description" render={({ field }) => (
          <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea placeholder="Describe the financial impact..." {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="isRecoverable" render={({ field }) => (
          <FormItem className="flex items-center gap-3 space-y-0 rounded-xl border p-4 bg-muted/20">
            <FormControl>
              <input type="checkbox" checked={field.value} onChange={field.onChange}
                className="h-4 w-4 rounded border-input accent-primary" />
            </FormControl>
            <div>
              <FormLabel className="font-medium">Recoverable Cost</FormLabel>
              <p className="text-xs text-muted-foreground">Check if this cost can be recovered (e.g. contractor penalties)</p>
            </div>
          </FormItem>
        )} />
        <Button type="submit" className="w-full" disabled={isPending} data-testid="button-save-financial">
          {isPending ? "Recording..." : "Record Financial Impact"}
        </Button>
      </form>
    </Form>
  );
}

function CommentsSection({ projectId }: { projectId: number }) {
  const { user, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [commentText, setCommentText] = useState("");

  const { data: comments = [], isLoading: commentsLoading } = useQuery<Comment[]>({
    queryKey: ['/api/projects', projectId, 'comments'],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/comments`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load comments");
      return res.json();
    },
  });

  const addComment = useMutation({
    mutationFn: async (content: string) => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/comments`, { content });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'comments'] });
      setCommentText("");
      toast({ title: "Comment added" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to add comment", description: err.message, variant: "destructive" });
    },
  });

  const deleteComment = useMutation({
    mutationFn: async (commentId: number) => {
      await apiRequest("DELETE", `/api/comments/${commentId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'comments'] });
      toast({ title: "Comment deleted" });
    },
    onError: (err: Error) => {
      toast({ title: "Failed to delete comment", description: err.message, variant: "destructive" });
    },
  });

  const getInitials = (name: string | null | undefined) => {
    if (!name) return "?";
    return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addComment.mutate(commentText.trim());
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <MessageSquare className="w-5 h-5 text-muted-foreground" />
        <h2 className="text-lg font-bold" data-testid="text-comments-heading">
          Comments ({comments.length})
        </h2>
      </div>

      {isAuthenticated && (
        <Card className="rounded-2xl shadow-sm border">
          <CardContent className="p-4">
            <form onSubmit={handleSubmit} className="flex gap-3">
              <Avatar className="shrink-0">
                <AvatarFallback className="text-xs bg-primary/10 text-primary">
                  {getInitials(user?.firstName || user?.email)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 flex gap-2">
                <Textarea
                  data-testid="input-comment"
                  placeholder="Add a comment..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  className="min-h-[44px] resize-none flex-1"
                />
                <Button
                  type="submit"
                  size="icon"
                  data-testid="button-submit-comment"
                  disabled={addComment.isPending || !commentText.trim()}
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {commentsLoading && (
        <div className="space-y-4">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      )}

      {!commentsLoading && comments.length === 0 && (
        <div className="p-8 text-center text-muted-foreground bg-accent/20 rounded-2xl border border-dashed">
          No comments yet. Be the first to add a comment.
        </div>
      )}

      {!commentsLoading && comments.length > 0 && (
        <div className="space-y-4">
          {comments.map((comment: Comment) => (
            <div
              key={comment.id}
              data-testid={`card-comment-${comment.id}`}
              className="flex gap-3 p-4 bg-card rounded-xl border"
            >
              <Avatar className="shrink-0">
                <AvatarFallback className="text-xs bg-muted text-muted-foreground">
                  {getInitials(comment.userName)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-sm text-foreground" data-testid={`text-comment-author-${comment.id}`}>
                    {comment.userName || "Unknown User"}
                  </span>
                  <span className="text-xs text-muted-foreground" data-testid={`text-comment-time-${comment.id}`}>
                    {comment.createdAt ? format(new Date(comment.createdAt), 'MMM dd, yyyy HH:mm') : ''}
                  </span>
                </div>
                <p className="text-sm text-foreground mt-1 whitespace-pre-wrap" data-testid={`text-comment-content-${comment.id}`}>
                  {comment.content}
                </p>
              </div>
              {user && user.id === comment.userId && (
                <Button
                  variant="ghost"
                  size="icon"
                  data-testid={`button-delete-comment-${comment.id}`}
                  onClick={() => {
                    if (confirm("Delete this comment?")) {
                      deleteComment.mutate(comment.id);
                    }
                  }}
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function InfoCard({ icon, label, value }: { icon: React.ReactNode, label: string, value: string }) {
  return (
    <div className="bg-card p-4 rounded-xl border shadow-sm flex items-start gap-3">
      <div className="p-2 bg-muted rounded-lg text-muted-foreground">{icon}</div>
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
        <p className="font-medium text-foreground">{value}</p>
      </div>
    </div>
  );
}
