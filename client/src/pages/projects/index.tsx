import { useState, type DragEvent } from "react";
import { Link } from "wouter";
import { useProjects, useCreateProject, useUpdateProject } from "@/hooks/use-projects";
import { RagBadge, StatusBadge } from "@/components/ui-badges";
import { format } from "date-fns";
import { Plus, Search, Building2, Calendar, FileText, LayoutGrid, Columns3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import type { Project, ProjectTemplate } from "@shared/schema";

const createSchema = z.object({
  name: z.string().min(1, "Name is required"),
  businessUnit: z.string().min(1, "Business Unit is required"),
  projectType: z.string().min(1, "Project Type is required"),
  priority: z.string().min(1, "Priority is required"),
  sponsor: z.string().min(1, "Sponsor is required"),
  pmoOwner: z.string().min(1, "PMO Owner is required"),
  plannedStartDate: z.coerce.date(),
  plannedEndDate: z.coerce.date(),
  approvedBudget: z.coerce.number().min(0, "Budget must be positive"),
  description: z.string().optional(),
});

const KANBAN_STATUSES = ["Pending", "In Progress", "On Hold", "Completed", "Cancelled"] as const;

const STATUS_COLORS: Record<string, string> = {
  "Pending": "border-t-slate-400",
  "In Progress": "border-t-blue-500",
  "On Hold": "border-t-orange-500",
  "Completed": "border-t-emerald-500",
  "Cancelled": "border-t-red-500",
};

const STATUS_HEADER_COLORS: Record<string, string> = {
  "Pending": "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  "In Progress": "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  "On Hold": "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300",
  "Completed": "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  "Cancelled": "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
};

function PriorityBadge({ priority }: { priority: string }) {
  const colors: Record<string, string> = {
    "Critical": "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800",
    "High": "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800",
    "Medium": "bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800",
    "Low": "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800",
  };
  return (
    <Badge variant="outline" className={`text-[10px] font-semibold ${colors[priority] || ""} no-default-hover-elevate`} data-testid={`badge-priority-${priority}`}>
      {priority}
    </Badge>
  );
}

function KanbanCard({ project, onDragStart }: { project: Project; onDragStart: (e: DragEvent, projectId: number) => void }) {
  const percentComplete = project.percentComplete ?? 0;

  return (
    <Link href={`/projects/${project.id}`}>
      <Card
        draggable
        onDragStart={(e) => {
          e.stopPropagation();
          onDragStart(e, project.id);
        }}
        className={`p-3 cursor-grab active:cursor-grabbing border-t-2 ${STATUS_COLORS[project.status] || "border-t-slate-300"} hover-elevate`}
        data-testid={`card-kanban-project-${project.id}`}
      >
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge variant="outline" className="text-[10px] font-bold text-primary bg-primary/10 border-primary/20 no-default-hover-elevate" data-testid={`badge-projectid-${project.id}`}>
              {project.projectId}
            </Badge>
            <RagBadge status={project.ragStatus} />
          </div>

          <h4 className="font-semibold text-sm leading-tight line-clamp-2" data-testid={`text-project-name-${project.id}`}>
            {project.name}
          </h4>

          <div className="flex items-center gap-1.5 flex-wrap">
            <PriorityBadge priority={project.priority} />
          </div>

          <div className="text-xs text-muted-foreground truncate" data-testid={`text-pmo-owner-${project.id}`}>
            {project.pmoOwner}
          </div>

          <div className="text-xs font-medium text-foreground" data-testid={`text-budget-${project.id}`}>
            AED {(Number(project.approvedBudget) / 1000000).toFixed(1)}M
          </div>

          <div className="space-y-1">
            <div className="flex justify-between items-center text-[10px] text-muted-foreground">
              <span>Progress</span>
              <span data-testid={`text-percent-${project.id}`}>{percentComplete}%</span>
            </div>
            <Progress value={percentComplete} className="h-1.5" data-testid={`progress-project-${project.id}`} />
          </div>
        </div>
      </Card>
    </Link>
  );
}

function KanbanColumn({
  status,
  projects,
  onDragStart,
  onDrop,
  onDragOver,
  dragOverStatus,
}: {
  status: string;
  projects: Project[];
  onDragStart: (e: DragEvent, projectId: number) => void;
  onDrop: (e: DragEvent, status: string) => void;
  onDragOver: (e: DragEvent, status: string) => void;
  dragOverStatus: string | null;
}) {
  const isOver = dragOverStatus === status;

  return (
    <div
      className={`flex flex-col min-w-[260px] max-w-[320px] flex-1 rounded-md transition-colors ${isOver ? "bg-accent/40" : "bg-accent/10"}`}
      onDragOver={(e) => onDragOver(e, status)}
      onDrop={(e) => onDrop(e, status)}
      data-testid={`kanban-column-${status.toLowerCase().replace(/\s+/g, "-")}`}
    >
      <div className={`flex items-center justify-between gap-2 px-3 py-2 rounded-t-md ${STATUS_HEADER_COLORS[status] || ""}`}>
        <span className="font-semibold text-sm">{status}</span>
        <Badge variant="secondary" className="text-[10px] no-default-hover-elevate" data-testid={`badge-count-${status.toLowerCase().replace(/\s+/g, "-")}`}>
          {projects.length}
        </Badge>
      </div>

      <div className="flex flex-col gap-2 p-2 flex-1 overflow-y-auto max-h-[calc(100vh-280px)]">
        {projects.map((project) => (
          <KanbanCard key={project.id} project={project} onDragStart={onDragStart} />
        ))}
        {projects.length === 0 && (
          <div className="py-8 text-center text-xs text-muted-foreground border border-dashed rounded-md">
            No projects
          </div>
        )}
      </div>
    </div>
  );
}

export default function ProjectsList() {
  const { data: projects, isLoading } = useProjects();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "kanban">("grid");
  const [dragOverStatus, setDragOverStatus] = useState<string | null>(null);
  const [draggedProjectId, setDraggedProjectId] = useState<number | null>(null);
  const { mutate: createProject, isPending } = useCreateProject();
  const { mutate: updateProject } = useUpdateProject();
  const { toast } = useToast();

  const { data: templates } = useQuery<ProjectTemplate[]>({ queryKey: ['/api/templates'] });

  const form = useForm<z.infer<typeof createSchema>>({
    resolver: zodResolver(createSchema),
    defaultValues: {
      priority: "Medium",
    }
  });

  const applyTemplate = (templateId: string) => {
    const t = templates?.find(t => t.id === Number(templateId));
    if (t) {
      form.setValue("projectType", t.projectType);
      if (t.description) form.setValue("description", t.description);
    }
  };

  const onSubmit = (data: z.infer<typeof createSchema>) => {
    createProject(data as any, {
      onSuccess: () => {
        setOpen(false);
        form.reset();
        toast({ title: "Project created successfully" });
      },
      onError: (err) => {
        toast({ title: "Failed to create project", description: err.message, variant: "destructive" });
      }
    });
  };

  const filtered = projects?.filter(p => 
    p.name.toLowerCase().includes(search.toLowerCase()) || 
    p.projectId.toLowerCase().includes(search.toLowerCase())
  );

  const handleDragStart = (e: DragEvent, projectId: number) => {
    e.dataTransfer.setData("text/plain", projectId.toString());
    e.dataTransfer.effectAllowed = "move";
    setDraggedProjectId(projectId);
  };

  const handleDragOver = (e: DragEvent, status: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverStatus(status);
  };

  const handleDrop = (e: DragEvent, newStatus: string) => {
    e.preventDefault();
    setDragOverStatus(null);
    const projectId = parseInt(e.dataTransfer.getData("text/plain"), 10);
    if (isNaN(projectId)) return;

    const project = projects?.find((p) => p.id === projectId);
    if (!project || project.status === newStatus) {
      setDraggedProjectId(null);
      return;
    }

    updateProject(
      { id: projectId, updates: { status: newStatus } },
      {
        onSuccess: () => {
          toast({ title: `Project moved to ${newStatus}` });
        },
        onError: (err) => {
          toast({ title: "Failed to update status", description: err.message, variant: "destructive" });
        },
      }
    );
    setDraggedProjectId(null);
  };

  const projectsByStatus = (status: string) =>
    (filtered || []).filter((p) => p.status === status);

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground" data-testid="text-page-title">Projects Portfolio</h1>
          <p className="text-muted-foreground mt-1">Manage and monitor all infrastructure initiatives.</p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-new-project">
              <Plus className="w-4 h-4 mr-2" />
              New Project
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-display">Create New Project</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
                <div className="mb-2">
                  <label className="text-sm font-medium mb-1 block">Use Template</label>
                  <Select onValueChange={applyTemplate}>
                    <SelectTrigger data-testid="select-template">
                      <SelectValue placeholder={templates && templates.length > 0 ? "Optional: apply a project template..." : "No templates available — create one in Admin"} />
                    </SelectTrigger>
                    <SelectContent>
                      {templates && templates.length > 0 ? (
                        templates.map(t => (
                          <SelectItem key={t.id} value={String(t.id)} data-testid={`template-option-${t.id}`}>{t.name} ({t.projectType})</SelectItem>
                        ))
                      ) : (
                        <div className="px-3 py-2 text-sm text-muted-foreground">No templates yet. Create one in Admin &gt; Templates.</div>
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem><FormLabel>Project Name</FormLabel><FormControl><Input placeholder="Data Center Upgrade" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="businessUnit" render={({ field }) => (
                    <FormItem><FormLabel>Business Unit</FormLabel><FormControl><Input placeholder="IT Infrastructure" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="projectType" render={({ field }) => (
                    <FormItem><FormLabel>Project Type</FormLabel><FormControl><Input placeholder="Capital Expenditure" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="sponsor" render={({ field }) => (
                    <FormItem><FormLabel>Sponsor</FormLabel><FormControl><Input placeholder="John Doe" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="pmoOwner" render={({ field }) => (
                    <FormItem><FormLabel>PMO Owner</FormLabel><FormControl><Input placeholder="Jane Smith" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="plannedStartDate" render={({ field }) => (
                    <FormItem><FormLabel>Planned Start Date</FormLabel><FormControl><Input type="date" {...field} value={field.value ? new Date(field.value).toISOString().split('T')[0] : ''} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="plannedEndDate" render={({ field }) => (
                    <FormItem><FormLabel>Planned End Date</FormLabel><FormControl><Input type="date" {...field} value={field.value ? new Date(field.value).toISOString().split('T')[0] : ''} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="priority" render={({ field }) => (
                    <FormItem><FormLabel>Priority</FormLabel>
                      <FormControl>
                        <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" {...field}>
                          <option value="Critical">Critical</option>
                          <option value="High">High</option>
                          <option value="Medium">Medium</option>
                          <option value="Low">Low</option>
                        </select>
                      </FormControl><FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="approvedBudget" render={({ field }) => (
                    <FormItem><FormLabel>Approved Budget (AED)</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="description" render={({ field }) => (
                  <FormItem><FormLabel>Description</FormLabel><FormControl><textarea className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <Button type="submit" className="w-full" disabled={isPending} data-testid="button-submit-project">{isPending ? "Creating..." : "Create Project"}</Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="bg-card rounded-2xl border shadow-sm p-2 flex items-center gap-2 max-w-md flex-1">
          <Search className="w-5 h-5 text-muted-foreground ml-2" />
          <Input 
            placeholder="Search projects..." 
            value={search} 
            onChange={e => setSearch(e.target.value)}
            className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 px-2"
            data-testid="input-search-projects"
          />
        </div>

        <div className="flex items-center gap-1 bg-card rounded-md border p-1">
          <Button
            size="sm"
            variant={viewMode === "grid" ? "default" : "ghost"}
            onClick={() => setViewMode("grid")}
            data-testid="button-view-grid"
          >
            <LayoutGrid className="w-4 h-4 mr-1.5" />
            Grid
          </Button>
          <Button
            size="sm"
            variant={viewMode === "kanban" ? "default" : "ghost"}
            onClick={() => setViewMode("kanban")}
            data-testid="button-view-kanban"
          >
            <Columns3 className="w-4 h-4 mr-1.5" />
            Kanban
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-64 rounded-2xl" />)}
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered?.map(project => (
            <Link key={project.id} href={`/projects/${project.id}`}>
              <div className="group cursor-pointer bg-card hover-elevate rounded-2xl border p-6 transition-all duration-300 flex flex-col h-full" data-testid={`card-project-${project.id}`}>
                <div className="flex justify-between items-start mb-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md">{project.projectId}</span>
                      <RagBadge status={project.ragStatus} />
                    </div>
                    <h3 className="font-display font-bold text-xl leading-tight line-clamp-2 group-hover:text-primary transition-colors">{project.name}</h3>
                  </div>
                </div>

                <div className="space-y-3 mt-auto">
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <Building2 className="w-4 h-4" />
                    <span className="truncate">{project.businessUnit}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <FileText className="w-4 h-4" />
                    <span>{project.projectType}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <Calendar className="w-4 h-4" />
                    <span>{format(new Date(project.plannedEndDate), 'MMM dd, yyyy')}</span>
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t flex justify-between items-center gap-2 flex-wrap">
                  <StatusBadge status={project.status} />
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Budget</p>
                    <p className="font-semibold text-foreground">AED {(Number(project.approvedBudget)/1000000).toFixed(1)}M</p>
                  </div>
                </div>
              </div>
            </Link>
          ))}
          {filtered?.length === 0 && (
            <div className="col-span-full py-12 text-center text-muted-foreground bg-accent/20 rounded-2xl border border-dashed">
              No projects found matching "{search}"
            </div>
          )}
        </div>
      ) : (
        <div
          className="flex gap-4 overflow-x-auto pb-4"
          onDragLeave={() => setDragOverStatus(null)}
          data-testid="kanban-board"
        >
          {KANBAN_STATUSES.map((status) => (
            <KanbanColumn
              key={status}
              status={status}
              projects={projectsByStatus(status)}
              onDragStart={handleDragStart}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              dragOverStatus={dragOverStatus}
            />
          ))}
        </div>
      )}
    </div>
  );
}
