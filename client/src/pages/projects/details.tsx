import { useState, useRef } from "react";
import { useParams, Link, useLocation } from "wouter";
import { useProject, useUpdateProject, useDeleteProject } from "@/hooks/use-projects";
import { useStakeholders, useAddProjectStakeholder, useRemoveProjectStakeholder } from "@/hooks/use-stakeholders";
import { useCreateStage, useUpdateStage } from "@/hooks/use-stages";
import { useCreateFinancialImpact } from "@/hooks/use-financial";
import { useAuth } from "@/hooks/use-auth";
import { RagBadge, StatusBadge, SeverityBadge, PriorityBadge } from "@/components/ui-badges";
import { format, formatDistanceToNow, isToday, isYesterday } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Building2, UserCircle, Calendar, AlertCircle, DollarSign, Clock, FileText, Plus, Pencil, Trash2, UserPlus, X, MessageSquare, Send, ShieldAlert, ListChecks, ChevronDown, ChevronRight, Upload, Download, Paperclip, File, Copy, History, GitPullRequest, Check, Ban, Sparkles, Loader2, ThumbsUp, XCircle } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { Comment, SubTask, ProjectRisk, ContractorPenalty, ProjectCost, ProjectAttachment, ActivityLog, ChangeRequest, CostForecast } from "@shared/schema";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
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
  location: z.string().optional(),
  targetGoLiveDate: z.string().optional(),
  plannedStartDate: z.string().min(1),
  plannedEndDate: z.string().min(1),
  actualStartDate: z.string().optional(),
  actualEndDate: z.string().optional(),
  approvedBudget: z.coerce.number().min(0),
  percentComplete: z.coerce.number().min(0).max(100).optional(),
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

const subTaskSchema = z.object({
  name: z.string().min(1, "Task name is required"),
  description: z.string().optional(),
  status: z.string().min(1),
  assignee: z.string().optional(),
  assigneeEmail: z.string().email("Invalid email").optional().or(z.literal("")),
  estimatedCost: z.string().optional(),
  actualCost: z.string().optional(),
  plannedStartDate: z.string().optional(),
  plannedEndDate: z.string().optional(),
  actualStartDate: z.string().optional(),
  actualEndDate: z.string().optional(),
});

const projectRiskSchema = z.object({
  riskType: z.string().min(1, "Risk type is required"),
  description: z.string().min(1, "Description is required"),
  costPerDay: z.string().optional(),
  estimatedTotalCost: z.string().optional(),
  likelihood: z.string().min(1),
  impact: z.string().min(1),
  status: z.string().min(1),
  mitigationPlan: z.string().optional(),
});

function InlineAttachments({ entityType, entityId, projectId }: { entityType: "stage" | "subtask"; entityId: number; projectId: number }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [expanded, setExpanded] = useState(false);
  const endpoint = entityType === "stage" ? `/api/stages/${entityId}/attachments` : `/api/subtasks/${entityId}/attachments`;

  const { data: attachments = [] } = useQuery<ProjectAttachment[]>({
    queryKey: [endpoint],
    enabled: expanded,
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(endpoint, { method: "POST", body: formData, credentials: "include" });
      if (!res.ok) throw new Error("Upload failed");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [endpoint] });
      toast({ title: "File uploaded" });
    },
    onError: () => toast({ title: "Upload failed", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/attachments/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [endpoint] });
      toast({ title: "File deleted" });
    },
    onError: () => toast({ title: "Failed to delete file", variant: "destructive" }),
  });

  return (
    <div className="mt-2">
      <button
        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
        onClick={() => setExpanded(!expanded)}
        data-testid={`button-toggle-attachments-${entityType}-${entityId}`}
      >
        <Paperclip className="w-3 h-3" />
        <span>Attachments</span>
        {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
      </button>
      {expanded && (
        <div className="mt-1 pl-4 space-y-1">
          {attachments.map((att: any) => (
            <div key={att.id} className="flex items-center gap-2 text-xs" data-testid={`attachment-${entityType}-${att.id}`}>
              <File className="w-3 h-3 text-muted-foreground" />
              <a href={`/api/attachments/${att.id}/download`} className="text-primary hover:underline truncate max-w-[200px]">{att.originalName}</a>
              <span className="text-muted-foreground">{att.fileSize ? `${(att.fileSize / 1024).toFixed(0)} KB` : ""}</span>
              <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => { if (confirm("Delete?")) deleteMutation.mutate(att.id); }} data-testid={`button-delete-attachment-${att.id}`}>
                <X className="w-3 h-3 text-destructive" />
              </Button>
            </div>
          ))}
          <input type="file" ref={fileRef} className="hidden" onChange={(e) => { if (e.target.files?.[0]) uploadMutation.mutate(e.target.files[0]); e.target.value = ""; }} />
          <Button variant="ghost" size="sm" className="h-6 text-xs gap-1" onClick={() => fileRef.current?.click()} disabled={uploadMutation.isPending} data-testid={`button-upload-${entityType}-${entityId}`}>
            <Upload className="w-3 h-3" /> {uploadMutation.isPending ? "Uploading..." : "Add File"}
          </Button>
        </div>
      )}
    </div>
  );
}

const COST_CATEGORIES = [
  "Materials & Equipment",
  "Labor & Manpower",
  "Subcontractor",
  "Consultancy & Design",
  "Permits & Approvals",
  "Transportation & Logistics",
  "IT & Technology",
  "Utilities & Services",
  "Contingency",
  "Other",
];

function CostsSection({ projectId, approvedBudget }: { projectId: number; approvedBudget: number }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [category, setCategory] = useState(COST_CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [vendor, setVendor] = useState("");
  const [invoiceRef, setInvoiceRef] = useState("");
  const [costDate, setCostDate] = useState(new Date().toISOString().split("T")[0]);

  const { data: costs, isLoading } = useQuery<ProjectCost[]>({
    queryKey: ["/api/projects", projectId, "costs"],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/costs`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch costs");
      return res.json();
    },
  });

  const addCostMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/costs`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "costs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ['/api/projects/:id', projectId] });
      toast({ title: "Cost added" });
      setAddOpen(false);
      setDescription("");
      setAmount("");
      setVendor("");
      setInvoiceRef("");
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const deleteCostMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/costs/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "costs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ['/api/projects/:id', projectId] });
      toast({ title: "Cost entry deleted" });
    },
    onError: (err: Error) => {
      toast({ title: "Delete failed", description: err.message, variant: "destructive" });
    },
  });

  const totalCost = costs?.reduce((sum, c) => sum + Number(c.amount), 0) || 0;
  const variance = approvedBudget - totalCost;
  const usagePercent = approvedBudget > 0 ? (totalCost / approvedBudget) * 100 : 0;

  const costsByCategory: Record<string, number> = {};
  costs?.forEach((c) => {
    costsByCategory[c.category] = (costsByCategory[c.category] || 0) + Number(c.amount);
  });

  const handleAddCost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || !amount.trim()) {
      toast({ title: "Error", description: "Description and amount are required", variant: "destructive" });
      return;
    }
    addCostMutation.mutate({ category, description: description.trim(), amount: Number(amount), vendor: vendor.trim() || null, invoiceRef: invoiceRef.trim() || null, costDate });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-bold">Cost Tracker</h2>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="sm" data-testid="button-add-cost">
              <Plus className="w-4 h-4 mr-2" /> Add Cost
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg rounded-2xl">
            <DialogHeader>
              <DialogTitle className="font-display">Add Cost Entry</DialogTitle>
              <DialogDescription>Record a new cost against this project.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddCost} className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="cost-category">Category</Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger data-testid="select-cost-category"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {COST_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cost-amount">Amount (AED)</Label>
                  <Input id="cost-amount" type="number" step="0.01" min="0" data-testid="input-cost-amount" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="cost-description">Description</Label>
                <Input id="cost-description" data-testid="input-cost-description" value={description} onChange={e => setDescription(e.target.value)} placeholder="e.g. Steel reinforcement for foundation" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="cost-vendor">Vendor</Label>
                  <Input id="cost-vendor" data-testid="input-cost-vendor" value={vendor} onChange={e => setVendor(e.target.value)} placeholder="Optional" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cost-invoice">Invoice Ref</Label>
                  <Input id="cost-invoice" data-testid="input-cost-invoice" value={invoiceRef} onChange={e => setInvoiceRef(e.target.value)} placeholder="Optional" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cost-date">Date</Label>
                  <Input id="cost-date" type="date" data-testid="input-cost-date" value={costDate} onChange={e => setCostDate(e.target.value)} />
                </div>
              </div>
              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={addCostMutation.isPending} data-testid="button-submit-cost">
                  {addCostMutation.isPending ? "Adding..." : "Add Cost"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="rounded-2xl shadow-sm border">
          <CardContent className="p-5 text-center">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1">Total Cost</p>
            <p className="text-2xl font-bold text-foreground" data-testid="text-total-cost">AED {totalCost.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground mt-1">{costs?.length || 0} entries</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl shadow-sm border">
          <CardContent className="p-5 text-center">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1">Budget Usage</p>
            <p className={`text-2xl font-bold ${usagePercent > 100 ? 'text-red-600' : usagePercent > 80 ? 'text-amber-600' : 'text-emerald-600'}`}>
              {usagePercent.toFixed(1)}%
            </p>
            <div className="w-full bg-muted rounded-full h-2 mt-2">
              <div className={`h-2 rounded-full transition-all ${usagePercent > 100 ? 'bg-red-500' : usagePercent > 80 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(usagePercent, 100)}%` }} />
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl shadow-sm border">
          <CardContent className="p-5 text-center">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1">Variance</p>
            <p className={`text-2xl font-bold ${variance < 0 ? 'text-red-600' : 'text-emerald-600'}`} data-testid="text-cost-variance">
              {variance < 0 ? '-' : ''}AED {Math.abs(variance).toLocaleString()}
            </p>
            <p className="text-xs text-muted-foreground mt-1">{variance < 0 ? 'Over budget' : 'Under budget'}</p>
          </CardContent>
        </Card>
      </div>

      {Object.keys(costsByCategory).length > 0 && (
        <Card className="rounded-2xl shadow-sm border">
          <CardContent className="p-5">
            <p className="text-sm font-bold text-muted-foreground uppercase tracking-widest mb-3">Cost by Category</p>
            <div className="space-y-2">
              {Object.entries(costsByCategory).sort((a, b) => b[1] - a[1]).map(([cat, catTotal]) => (
                <div key={cat} className="flex items-center justify-between">
                  <span className="text-sm text-foreground">{cat}</span>
                  <div className="flex items-center gap-3">
                    <div className="w-32 bg-muted rounded-full h-2">
                      <div className="h-2 rounded-full bg-primary transition-all" style={{ width: `${totalCost > 0 ? (catTotal / totalCost) * 100 : 0}%` }} />
                    </div>
                    <span className="text-sm font-medium text-foreground w-28 text-right">AED {catTotal.toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="rounded-2xl shadow-sm border">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 space-y-3">
              {[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : !costs || costs.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <DollarSign className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No cost entries yet</p>
              <p className="text-sm mt-1">Click "Add Cost" to start recording project costs.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="p-3 text-xs font-semibold text-muted-foreground uppercase">Date</th>
                    <th className="p-3 text-xs font-semibold text-muted-foreground uppercase">Category</th>
                    <th className="p-3 text-xs font-semibold text-muted-foreground uppercase">Description</th>
                    <th className="p-3 text-xs font-semibold text-muted-foreground uppercase">Vendor</th>
                    <th className="p-3 text-xs font-semibold text-muted-foreground uppercase">Invoice</th>
                    <th className="p-3 text-xs font-semibold text-muted-foreground uppercase text-right">Amount</th>
                    <th className="p-3 text-xs font-semibold text-muted-foreground uppercase">Added By</th>
                    <th className="p-3 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {costs.map(cost => (
                    <tr key={cost.id} className="hover:bg-muted/20 transition-colors" data-testid={`row-cost-${cost.id}`}>
                      <td className="p-3 text-sm text-foreground whitespace-nowrap">{cost.costDate ? format(new Date(cost.costDate), "MMM dd, yyyy") : "—"}</td>
                      <td className="p-3"><Badge variant="outline" className="text-xs">{cost.category}</Badge></td>
                      <td className="p-3 text-sm text-foreground">{cost.description}</td>
                      <td className="p-3 text-sm text-muted-foreground">{cost.vendor || "—"}</td>
                      <td className="p-3 text-sm text-muted-foreground font-mono">{cost.invoiceRef || "—"}</td>
                      <td className="p-3 text-sm font-semibold text-foreground text-right whitespace-nowrap">AED {Number(cost.amount).toLocaleString()}</td>
                      <td className="p-3 text-xs text-muted-foreground">{cost.addedByName || "—"}</td>
                      <td className="p-3">
                        <Button variant="ghost" size="icon" onClick={() => deleteCostMutation.mutate(cost.id)} disabled={deleteCostMutation.isPending} data-testid={`button-delete-cost-${cost.id}`}>
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-muted/30 font-semibold">
                    <td colSpan={5} className="p-3 text-sm text-foreground text-right">Total</td>
                    <td className="p-3 text-sm text-foreground text-right whitespace-nowrap">AED {totalCost.toLocaleString()}</td>
                    <td colSpan={2}></td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function ProjectDetails() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const id = Number(params.id);
  const { data: project, isLoading } = useProject(id);
  const { data: allStakeholders } = useStakeholders();
  const { data: roleData } = useQuery<{ role: string }>({ queryKey: ["/api/me/role"] });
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
  const queryClient = useQueryClient();

  const cloneProjectMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/projects/${id}/clone`);
      return res.json();
    },
    onSuccess: (newProject: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Project cloned successfully" });
      setLocation(`/projects/${newProject.id}`);
    },
    onError: (err: Error) => {
      toast({ title: "Clone failed", description: err.message, variant: "destructive" });
    },
  });

  if (isLoading) return <div className="p-8"><Skeleton className="h-[400px] w-full rounded-2xl" /></div>;
  if (!project) return <div className="p-8 text-center text-muted-foreground">Project not found</div>;

  const toDateStr = (d: any) => { if (!d) return ''; const dt = new Date(d); return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`; };

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <Link href="/projects" className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-primary transition-colors">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Projects
        </Link>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" data-testid="button-clone-project" disabled={cloneProjectMutation.isPending}
            onClick={() => {
              if (confirm("Clone this project? A copy will be created with all stages and stakeholders.")) {
                cloneProjectMutation.mutate();
              }
            }}>
            <Copy className="w-4 h-4 mr-2" /> {cloneProjectMutation.isPending ? "Cloning..." : "Clone"}
          </Button>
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
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <Badge variant="secondary" className="px-3 py-1 text-sm font-bold bg-primary/10 text-primary">{project.projectId}</Badge>
              <RagBadge status={project.ragStatus} />
              <StatusBadge status={project.status} />
              <PriorityBadge priority={project.priority} />
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground tracking-tight break-words">{project.name}</h1>
            <p className="text-muted-foreground max-w-3xl">{project.description || "No description provided."}</p>
          </div>
          <div className="bg-background rounded-2xl p-6 border shadow-lg shadow-black/5 text-center w-full lg:min-w-[220px] lg:w-auto">
            <p className="text-sm font-bold text-muted-foreground uppercase tracking-widest mb-1">Budget</p>
            <p className="text-2xl font-bold text-foreground" data-testid="text-approved-budget">
              AED {Number(project.approvedBudget).toLocaleString()}
            </p>
            {Number((project as any).actualCost || 0) > 0 && (
              <div className="mt-2 pt-2 border-t">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Actual Cost</p>
                <p className={`text-lg font-bold ${Number((project as any).actualCost) > Number(project.approvedBudget) ? 'text-red-600' : 'text-emerald-600'}`} data-testid="text-actual-cost">
                  AED {Number((project as any).actualCost).toLocaleString()}
                </p>
                <p className="text-xs text-muted-foreground">
                  {((Number((project as any).actualCost) / Number(project.approvedBudget)) * 100).toFixed(1)}% of budget
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="bg-card border shadow-sm p-1 rounded-xl w-full flex overflow-x-auto flex-nowrap justify-start h-auto">
          {["Overview", "Stakeholders", "Stages & SLAs", "Risk Register", "Penalties", "Financial Impact", "Costs", "Cost Forecasts", "Change Requests", "Attachments", "Alerts", "Comments", "Activity"].map(tab => (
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
          <div className="bg-card rounded-2xl border p-5" data-testid="card-overall-progress">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Overall Progress</span>
              <span className="text-lg font-bold">{project.percentComplete || 0}%</span>
            </div>
            <div className="w-full bg-muted rounded-full h-3">
              <div
                className={`h-3 rounded-full transition-all ${(project.percentComplete || 0) >= 100 ? 'bg-emerald-500' : (project.percentComplete || 0) >= 70 ? 'bg-primary' : (project.percentComplete || 0) >= 30 ? 'bg-amber-500' : (project.percentComplete || 0) > 0 ? 'bg-red-500' : 'bg-muted-foreground/20'}`}
                style={{ width: `${Math.max(Math.min(project.percentComplete || 0, 100), 2)}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-2">Auto-calculated from stage and subtask completion</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <InfoCard icon={<Building2 />} label="Business Unit" value={project.businessUnit} />
            <InfoCard icon={<FileText />} label="Project Type" value={project.projectType} />
            <InfoCard icon={<UserCircle />} label="Sponsor" value={project.sponsor} />
            <InfoCard icon={<UserCircle className="text-primary" />} label="PMO Owner" value={project.pmoOwner} />
            {(project as any).location && <InfoCard icon={<Building2 className="text-blue-500" />} label="Location" value={(project as any).location} />}
            {(project as any).targetGoLiveDate && <InfoCard icon={<Calendar className="text-orange-500" />} label="Target Go-Live" value={format(new Date((project as any).targetGoLiveDate), 'MMM dd, yyyy')} />}
            <InfoCard icon={<Calendar />} label="Planned Start" value={format(new Date(project.plannedStartDate), 'MMM dd, yyyy')} />
            <InfoCard icon={<Calendar />} label="Planned End" value={format(new Date(project.plannedEndDate), 'MMM dd, yyyy')} />
            <InfoCard icon={<Calendar className="text-green-500" />} label="Actual Start" value={project.actualStartDate ? format(new Date(project.actualStartDate), 'MMM dd, yyyy') : 'Not started'} />
            <InfoCard icon={<Calendar className="text-green-500" />} label="Actual End" value={project.actualEndDate ? format(new Date(project.actualEndDate), 'MMM dd, yyyy') : 'Ongoing'} />
            <InfoCard icon={<DollarSign className="text-emerald-500" />} label="Approved Budget" value={`AED ${Number(project.approvedBudget).toLocaleString()}`} />
            <InfoCard icon={<DollarSign className={Number((project as any).actualCost || 0) > Number(project.approvedBudget) ? "text-red-500" : "text-blue-500"} />} label="Actual Cost" value={Number((project as any).actualCost || 0) > 0 ? `AED ${Number((project as any).actualCost).toLocaleString()}` : 'Not recorded'} />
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

                      <InlineAttachments entityType="stage" entityId={stage.id} projectId={id} />
                      <SubTasksSection stageId={stage.id} projectId={id} subTasks={stage.subTasks || []} allStakeholders={allStakeholders || []} />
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

        <TabsContent value="risk-register" className="mt-6">
          <RiskRegisterSection projectId={id} risks={project.risks || []} />
        </TabsContent>

        <TabsContent value="penalties" className="mt-6">
          <PenaltyLedgerSection projectId={id} penalties={project.contractorPenalties || []} />
        </TabsContent>

        <TabsContent value="costs" className="mt-6 space-y-4">
          <CostsSection projectId={id} approvedBudget={Number(project.approvedBudget)} />
        </TabsContent>

        <TabsContent value="attachments" className="mt-6 space-y-4">
          <AttachmentsSection projectId={id} />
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

        <TabsContent value="cost-forecasts" className="mt-6">
          <CostForecastsSection projectId={id} userRole={roleData?.role || "viewer"} />
        </TabsContent>

        <TabsContent value="change-requests" className="mt-6">
          <ChangeRequestsSection projectId={id} userRole={roleData?.role || "viewer"} />
        </TabsContent>

        <TabsContent value="activity" className="mt-6">
          <ActivitySection projectId={id} />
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
            targetGoLiveDate: data.targetGoLiveDate ? new Date(data.targetGoLiveDate) : null,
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
  const toDateStr = (d: any) => { if (!d) return ''; const dt = new Date(d); return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`; };
  const form = useForm<z.infer<typeof editProjectSchema>>({
    resolver: zodResolver(editProjectSchema),
    defaultValues: {
      name: project.name,
      businessUnit: project.businessUnit,
      projectType: project.projectType,
      priority: project.priority,
      sponsor: project.sponsor,
      pmoOwner: project.pmoOwner,
      location: (project as any).location || '',
      targetGoLiveDate: toDateStr((project as any).targetGoLiveDate),
      plannedStartDate: toDateStr(project.plannedStartDate),
      plannedEndDate: toDateStr(project.plannedEndDate),
      actualStartDate: toDateStr(project.actualStartDate),
      actualEndDate: toDateStr(project.actualEndDate),
      approvedBudget: Number(project.approvedBudget),
      percentComplete: project.percentComplete || 0,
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
              <FormField control={form.control} name="location" render={({ field }) => (
                <FormItem><FormLabel>Location</FormLabel><FormControl><Input placeholder="e.g. Dubai Marina" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="targetGoLiveDate" render={({ field }) => (
                <FormItem><FormLabel>Target Go-Live Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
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
                      <SelectItem value="Green">Green</SelectItem>
                      <SelectItem value="Amber">Amber</SelectItem>
                      <SelectItem value="Red">Red</SelectItem>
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
              <FormField control={form.control} name="percentComplete" render={({ field }) => (
                <FormItem><FormLabel>% Complete ({field.value || 0}%)</FormLabel><FormControl><Input type="range" min="0" max="100" step="5" {...field} className="accent-primary" /></FormControl><FormMessage /></FormItem>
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
                  <SelectItem value="Blocked">Blocked</SelectItem>
                  <SelectItem value="In Review">In Review</SelectItem>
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

function SubTasksSection({ stageId, projectId, subTasks: initialSubTasks, allStakeholders }: { stageId: number; projectId: number; subTasks: SubTask[]; allStakeholders: any[] }) {
  const [expanded, setExpanded] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createSubTask = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", `/api/stages/${stageId}/subtasks`, {
        ...data,
        projectId,
        stageId,
        estimatedCost: data.estimatedCost || undefined,
        actualCost: data.actualCost || undefined,
        plannedStartDate: data.plannedStartDate ? new Date(data.plannedStartDate) : undefined,
        plannedEndDate: data.plannedEndDate ? new Date(data.plannedEndDate) : undefined,
        actualStartDate: data.actualStartDate ? new Date(data.actualStartDate) : undefined,
        actualEndDate: data.actualEndDate ? new Date(data.actualEndDate) : undefined,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects/:id', projectId] });
      queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      setAddOpen(false);
      toast({ title: "Sub-task added" });
    },
    onError: (err: Error) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
  });

  const updateSubTask = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PUT", `/api/subtasks/${id}`, {
        ...data,
        estimatedCost: data.estimatedCost || undefined,
        actualCost: data.actualCost || undefined,
        plannedStartDate: data.plannedStartDate ? new Date(data.plannedStartDate) : undefined,
        plannedEndDate: data.plannedEndDate ? new Date(data.plannedEndDate) : undefined,
        actualStartDate: data.actualStartDate ? new Date(data.actualStartDate) : undefined,
        actualEndDate: data.actualEndDate ? new Date(data.actualEndDate) : undefined,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects/:id', projectId] });
      queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      setEditId(null);
      toast({ title: "Sub-task updated" });
    },
    onError: (err: Error) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
  });

  const deleteSubTask = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/subtasks/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects/:id', projectId] });
      queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      toast({ title: "Sub-task deleted" });
    },
    onError: (err: Error) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
  });

  const completedCount = initialSubTasks.filter(t => t.status === "Completed").length;
  const totalEstimated = initialSubTasks.reduce((sum, t) => sum + parseFloat(t.estimatedCost || "0"), 0);
  const totalActual = initialSubTasks.reduce((sum, t) => sum + parseFloat(t.actualCost || "0"), 0);
  const toDateStr = (d: any) => { if (!d) return ''; const dt = new Date(d); return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`; };

  return (
    <div className="mt-4 border-t pt-4">
      <div className="flex items-center justify-between">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
          data-testid={`button-toggle-subtasks-${stageId}`}
        >
          {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          <ListChecks className="w-4 h-4" />
          Sub-Tasks ({completedCount}/{initialSubTasks.length})
          {totalEstimated > 0 && (
            <span className="text-xs font-normal ml-2">
              Est: AED {totalEstimated.toLocaleString()} | Actual: AED {totalActual.toLocaleString()}
            </span>
          )}
        </button>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm" data-testid={`button-add-subtask-${stageId}`}>
              <Plus className="w-3 h-3 mr-1" /> Sub-Task
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
            <DialogHeader><DialogTitle>Add Sub-Task</DialogTitle></DialogHeader>
            <SubTaskForm
              onSubmit={(data) => createSubTask.mutate(data)}
              isPending={createSubTask.isPending}
              allStakeholders={allStakeholders}
            />
          </DialogContent>
        </Dialog>
      </div>

      {expanded && (
        <div className="mt-3 space-y-2">
          {initialSubTasks.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-3 bg-muted/20 rounded-lg">No sub-tasks yet</p>
          )}
          {[...initialSubTasks].sort((a, b) => {
            const aDate = a.actualStartDate || a.plannedStartDate || a.createdAt;
            const bDate = b.actualStartDate || b.plannedStartDate || b.createdAt;
            if (!aDate && !bDate) return 0;
            if (!aDate) return 1;
            if (!bDate) return -1;
            return new Date(aDate).getTime() - new Date(bDate).getTime();
          }).map(task => (
            <div key={task.id} className="flex items-center gap-3 p-3 bg-muted/20 rounded-lg text-sm" data-testid={`card-subtask-${task.id}`}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium">{task.name}</span>
                  <StatusBadge status={task.status} />
                  {task.assignee && <span className="text-xs text-muted-foreground">({task.assignee})</span>}
                  {(task as any).assigneeEmail && !task.assignee && <span className="text-xs text-muted-foreground">({(task as any).assigneeEmail})</span>}
                  {(task as any).assigneeEmail && <span className="text-xs bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded font-medium">External</span>}
                </div>
                {task.description && <p className="text-xs text-muted-foreground mt-1">{task.description}</p>}
                <div className="flex gap-4 mt-1 text-xs text-muted-foreground flex-wrap">
                  {task.estimatedCost && <span>Est: AED {Number(task.estimatedCost).toLocaleString()}</span>}
                  {task.actualCost && <span>Actual: AED {Number(task.actualCost).toLocaleString()}</span>}
                </div>
                <div className="flex gap-4 mt-1 text-xs text-muted-foreground flex-wrap">
                  {task.plannedStartDate && <span>Plan Start: {format(new Date(task.plannedStartDate), 'MMM dd, yyyy')}</span>}
                  {task.plannedEndDate && <span>Plan End: {format(new Date(task.plannedEndDate), 'MMM dd, yyyy')}</span>}
                  {task.actualStartDate && <span className="text-emerald-600">Actual Start: {format(new Date(task.actualStartDate), 'MMM dd, yyyy')}</span>}
                  {task.actualEndDate && <span className="text-emerald-600">Actual End: {format(new Date(task.actualEndDate), 'MMM dd, yyyy')}</span>}
                </div>
                <InlineAttachments entityType="subtask" entityId={task.id} projectId={projectId} />
              </div>
              <div className="flex gap-1 shrink-0">
                <Dialog open={editId === task.id} onOpenChange={(open) => setEditId(open ? task.id : null)}>
                  <DialogTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-7 w-7" data-testid={`button-edit-subtask-${task.id}`}>
                      <Pencil className="w-3 h-3" />
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
                    <DialogHeader><DialogTitle>Edit Sub-Task</DialogTitle></DialogHeader>
                    <SubTaskForm
                      defaultValues={{
                        name: task.name,
                        description: task.description || '',
                        status: task.status,
                        assignee: task.assignee || '',
                        assigneeEmail: (task as any).assigneeEmail || '',
                        estimatedCost: task.estimatedCost || '',
                        actualCost: task.actualCost || '',
                        plannedStartDate: toDateStr(task.plannedStartDate),
                        plannedEndDate: toDateStr(task.plannedEndDate),
                        actualStartDate: toDateStr(task.actualStartDate),
                        actualEndDate: toDateStr(task.actualEndDate),
                      }}
                      onSubmit={(data) => updateSubTask.mutate({ id: task.id, data })}
                      isPending={updateSubTask.isPending}
                      isEdit
                      allStakeholders={allStakeholders}
                    />
                  </DialogContent>
                </Dialog>
                <Button variant="ghost" size="icon" className="h-7 w-7" data-testid={`button-delete-subtask-${task.id}`}
                  onClick={() => { if (confirm("Delete this sub-task?")) deleteSubTask.mutate(task.id); }}>
                  <Trash2 className="w-3 h-3 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SubTaskForm({ onSubmit, isPending, isEdit, defaultValues, allStakeholders }: any) {
  const form = useForm<z.infer<typeof subTaskSchema>>({
    resolver: zodResolver(subTaskSchema),
    defaultValues: defaultValues || { status: "Pending" },
  });

  const { data: systemUsers } = useQuery<any[]>({
    queryKey: ["/api/admin/users"],
    retry: false,
  });

  const assigneeOptions = (() => {
    const names = new Set<string>();
    allStakeholders?.forEach((s: any) => { if (s.name) names.add(s.name); });
    systemUsers?.forEach((u: any) => {
      const fullName = [u.firstName, u.lastName].filter(Boolean).join(" ");
      if (fullName) names.add(fullName);
    });
    return Array.from(names).sort();
  })();

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-2">
        <FormField control={form.control} name="name" render={({ field }) => (
          <FormItem><FormLabel>Task Name</FormLabel><FormControl><Input placeholder="e.g. Install network cabling" {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="description" render={({ field }) => (
          <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea placeholder="Details..." {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <div className="grid grid-cols-2 gap-4">
          <FormField control={form.control} name="status" render={({ field }) => (
            <FormItem><FormLabel>Status</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                <SelectContent>
                  <SelectItem value="Pending">Pending</SelectItem>
                  <SelectItem value="In Progress">In Progress</SelectItem>
                  <SelectItem value="Blocked">Blocked</SelectItem>
                  <SelectItem value="In Review">In Review</SelectItem>
                  <SelectItem value="Completed">Completed</SelectItem>
                  <SelectItem value="On Hold">On Hold</SelectItem>
                </SelectContent>
              </Select><FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="assignee" render={({ field }) => (
            <FormItem><FormLabel>Assignee</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value || ""}>
                <FormControl><SelectTrigger data-testid="select-assignee"><SelectValue placeholder="Select assignee" /></SelectTrigger></FormControl>
                <SelectContent>
                  {assigneeOptions.map((name) => (
                    <SelectItem key={name} value={name}>{name}</SelectItem>
                  ))}
                </SelectContent>
              </Select><FormMessage />
            </FormItem>
          )} />
        </div>
        <FormField control={form.control} name="assigneeEmail" render={({ field }) => (
          <FormItem><FormLabel>Assignee Email <span className="text-xs text-muted-foreground font-normal">(for external users without system access)</span></FormLabel>
            <FormControl><Input type="email" placeholder="e.g. contractor@company.com" {...field} data-testid="input-assignee-email" /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <div className="grid grid-cols-2 gap-4">
          <FormField control={form.control} name="estimatedCost" render={({ field }) => (
            <FormItem><FormLabel>Estimated Cost (AED)</FormLabel><FormControl><Input type="number" step="0.01" placeholder="0.00" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="actualCost" render={({ field }) => (
            <FormItem><FormLabel>Actual Cost (AED)</FormLabel><FormControl><Input type="number" step="0.01" placeholder="0.00" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
        </div>
        <div className="grid grid-cols-2 gap-4">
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
        <Button type="submit" className="w-full" disabled={isPending} data-testid="button-save-subtask">
          {isPending ? "Saving..." : (isEdit ? "Update Sub-Task" : "Add Sub-Task")}
        </Button>
      </form>
    </Form>
  );
}

function RiskRegisterSection({ projectId, risks }: { projectId: number; risks: ProjectRisk[] }) {
  const [addOpen, setAddOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [triggerOpen, setTriggerOpen] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createRisk = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/risks`, {
        ...data,
        projectId,
        costPerDay: data.costPerDay || undefined,
        estimatedTotalCost: data.estimatedTotalCost || undefined,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects/:id', projectId] });
      setAddOpen(false);
      toast({ title: "Risk added to register" });
    },
    onError: (err: Error) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
  });

  const updateRisk = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PUT", `/api/risks/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects/:id', projectId] });
      setEditId(null);
      setTriggerOpen(null);
      toast({ title: "Risk updated" });
    },
    onError: (err: Error) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
  });

  const deleteRisk = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/risks/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects/:id', projectId] });
      toast({ title: "Risk removed" });
    },
    onError: (err: Error) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
  });

  const totalEstimatedRisk = risks.reduce((sum, r) => sum + parseFloat(r.estimatedTotalCost || "0"), 0);
  const totalTriggeredCost = risks.reduce((sum, r) => sum + parseFloat(r.triggeredCost || "0"), 0);
  const openRisks = risks.filter(r => r.status === "Open" || r.status === "Triggered");

  const getLikelihoodColor = (l: string) => {
    if (l === "High") return "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400";
    if (l === "Medium") return "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400";
    return "bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400";
  };

  const toDateStr = (d: any) => { if (!d) return ''; const dt = new Date(d); return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`; };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <ShieldAlert className="w-5 h-5" /> Risk Register
        </h2>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="sm" data-testid="button-add-risk">
              <Plus className="w-4 h-4 mr-2" /> Add Risk
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
            <DialogHeader><DialogTitle>Add Project Risk</DialogTitle></DialogHeader>
            <RiskForm
              onSubmit={(data: any) => createRisk.mutate(data)}
              isPending={createRisk.isPending}
            />
          </DialogContent>
        </Dialog>
      </div>

      {risks.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-card rounded-xl border p-4 text-center">
            <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Open Risks</p>
            <p className="text-2xl font-bold">{openRisks.length}</p>
          </div>
          <div className="bg-card rounded-xl border p-4 text-center">
            <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Estimated Exposure</p>
            <p className="text-2xl font-bold text-amber-600">AED {totalEstimatedRisk.toLocaleString()}</p>
          </div>
          <div className="bg-card rounded-xl border p-4 text-center">
            <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Triggered Cost</p>
            <p className="text-2xl font-bold text-red-600">AED {totalTriggeredCost.toLocaleString()}</p>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {risks.map(risk => (
          <Card key={risk.id} className="rounded-2xl shadow-sm border" data-testid={`card-risk-${risk.id}`}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <Badge variant="outline" className="font-bold">{risk.riskType}</Badge>
                    <Badge className={getLikelihoodColor(risk.likelihood)}>
                      {risk.likelihood} Likelihood
                    </Badge>
                    <Badge className={getLikelihoodColor(risk.impact)}>
                      {risk.impact} Impact
                    </Badge>
                    <Badge variant={risk.status === "Mitigated" ? "default" : risk.status === "Triggered" ? "destructive" : "secondary"}>
                      {risk.status}
                    </Badge>
                  </div>
                  <p className="text-sm text-foreground">{risk.description}</p>
                  <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                    {risk.costPerDay && <span>AED {Number(risk.costPerDay).toLocaleString()}/day</span>}
                    {risk.estimatedTotalCost && <span>Est. Total: AED {Number(risk.estimatedTotalCost).toLocaleString()}</span>}
                    {(risk.triggeredDays || 0) > 0 && (
                      <span className="text-red-600 font-medium">
                        Triggered: {risk.triggeredDays} days = AED {Number(risk.triggeredCost || 0).toLocaleString()}
                      </span>
                    )}
                  </div>
                  {risk.mitigationPlan && (
                    <div className="mt-2 p-2 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-900/50">
                      <p className="text-xs font-semibold text-blue-600 uppercase mb-1">Mitigation Plan</p>
                      <p className="text-xs text-blue-800 dark:text-blue-300">{risk.mitigationPlan}</p>
                    </div>
                  )}
                </div>
                <div className="flex gap-1 shrink-0">
                  {(risk.status === "Open" || risk.status === "Triggered") && risk.costPerDay && (
                    <Dialog open={triggerOpen === risk.id} onOpenChange={(open) => setTriggerOpen(open ? risk.id : null)}>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm" className="text-red-600 border-red-200" data-testid={`button-trigger-risk-${risk.id}`}>
                          <DollarSign className="w-3 h-3 mr-1" /> Record Impact
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-md rounded-2xl">
                        <DialogHeader><DialogTitle>Record Financial Impact from Risk</DialogTitle></DialogHeader>
                        <TriggerRiskForm
                          risk={risk}
                          onSubmit={(days: number) => {
                            const cost = days * parseFloat(risk.costPerDay || "0");
                            const prevDays = risk.triggeredDays || 0;
                            const prevCost = parseFloat(risk.triggeredCost || "0");
                            updateRisk.mutate({
                              id: risk.id,
                              data: {
                                status: "Triggered",
                                triggeredDays: prevDays + days,
                                triggeredCost: String(prevCost + cost),
                              },
                            });
                          }}
                          isPending={updateRisk.isPending}
                        />
                      </DialogContent>
                    </Dialog>
                  )}
                  <Dialog open={editId === risk.id} onOpenChange={(open) => setEditId(open ? risk.id : null)}>
                    <DialogTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8" data-testid={`button-edit-risk-${risk.id}`}>
                        <Pencil className="w-3 h-3" />
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
                      <DialogHeader><DialogTitle>Edit Risk</DialogTitle></DialogHeader>
                      <RiskForm
                        defaultValues={{
                          riskType: risk.riskType,
                          description: risk.description,
                          costPerDay: risk.costPerDay || '',
                          estimatedTotalCost: risk.estimatedTotalCost || '',
                          likelihood: risk.likelihood,
                          impact: risk.impact,
                          status: risk.status,
                          mitigationPlan: risk.mitigationPlan || '',
                        }}
                        onSubmit={(data: any) => updateRisk.mutate({ id: risk.id, data })}
                        isPending={updateRisk.isPending}
                        isEdit
                      />
                    </DialogContent>
                  </Dialog>
                  <Button variant="ghost" size="icon" className="h-8 w-8" data-testid={`button-delete-risk-${risk.id}`}
                    onClick={() => { if (confirm("Remove this risk?")) deleteRisk.mutate(risk.id); }}>
                    <Trash2 className="w-3 h-3 text-destructive" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}

        {risks.length === 0 && (
          <div className="p-8 text-center text-muted-foreground bg-accent/20 rounded-2xl border border-dashed">
            No risks registered. Click "Add Risk" to define project risks like rental costs, contractor standby, penalties, etc.
          </div>
        )}
      </div>
    </div>
  );
}

function RiskForm({ onSubmit, isPending, isEdit, defaultValues }: any) {
  const form = useForm<z.infer<typeof projectRiskSchema>>({
    resolver: zodResolver(projectRiskSchema),
    defaultValues: defaultValues || { likelihood: "Medium", impact: "Medium", status: "Open" },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-2">
        <FormField control={form.control} name="riskType" render={({ field }) => (
          <FormItem><FormLabel>Risk Type</FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl><SelectTrigger><SelectValue placeholder="Select risk type..." /></SelectTrigger></FormControl>
              <SelectContent>
                <SelectItem value="Rental / Lease Cost">Rental / Lease Cost</SelectItem>
                <SelectItem value="Contractor Standby">Contractor Standby</SelectItem>
                <SelectItem value="Equipment Idle Cost">Equipment Idle Cost</SelectItem>
                <SelectItem value="Penalty / LD Risk">Penalty / LD Risk</SelectItem>
                <SelectItem value="Resource Escalation">Resource Escalation</SelectItem>
                <SelectItem value="Material Price Escalation">Material Price Escalation</SelectItem>
                <SelectItem value="Permit / Authority Delay">Permit / Authority Delay</SelectItem>
                <SelectItem value="Revenue Loss">Revenue Loss</SelectItem>
                <SelectItem value="Insurance / Warranty Gap">Insurance / Warranty Gap</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select><FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="description" render={({ field }) => (
          <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea placeholder="Describe the risk and its context..." {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <div className="grid grid-cols-2 gap-4">
          <FormField control={form.control} name="costPerDay" render={({ field }) => (
            <FormItem><FormLabel>Cost Per Day (AED)</FormLabel><FormControl><Input type="number" step="0.01" placeholder="e.g. 5000" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="estimatedTotalCost" render={({ field }) => (
            <FormItem><FormLabel>Estimated Total (AED)</FormLabel><FormControl><Input type="number" step="0.01" placeholder="e.g. 150000" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
        </div>
        <div className="grid grid-cols-3 gap-4">
          <FormField control={form.control} name="likelihood" render={({ field }) => (
            <FormItem><FormLabel>Likelihood</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                <SelectContent>
                  <SelectItem value="Low">Low</SelectItem>
                  <SelectItem value="Medium">Medium</SelectItem>
                  <SelectItem value="High">High</SelectItem>
                </SelectContent>
              </Select><FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="impact" render={({ field }) => (
            <FormItem><FormLabel>Impact</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                <SelectContent>
                  <SelectItem value="Low">Low</SelectItem>
                  <SelectItem value="Medium">Medium</SelectItem>
                  <SelectItem value="High">High</SelectItem>
                </SelectContent>
              </Select><FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="status" render={({ field }) => (
            <FormItem><FormLabel>Status</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                <SelectContent>
                  <SelectItem value="Open">Open</SelectItem>
                  <SelectItem value="Triggered">Triggered</SelectItem>
                  <SelectItem value="Mitigated">Mitigated</SelectItem>
                  <SelectItem value="Closed">Closed</SelectItem>
                </SelectContent>
              </Select><FormMessage />
            </FormItem>
          )} />
        </div>
        <FormField control={form.control} name="mitigationPlan" render={({ field }) => (
          <FormItem><FormLabel>Mitigation Plan</FormLabel><FormControl><Textarea placeholder="How will you mitigate this risk?" {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <Button type="submit" className="w-full" disabled={isPending} data-testid="button-save-risk">
          {isPending ? "Saving..." : (isEdit ? "Update Risk" : "Add Risk")}
        </Button>
      </form>
    </Form>
  );
}

function TriggerRiskForm({ risk, onSubmit, isPending }: { risk: ProjectRisk; onSubmit: (days: number) => void; isPending: boolean }) {
  const [days, setDays] = useState(1);
  const costPerDay = parseFloat(risk.costPerDay || "0");
  const totalCost = days * costPerDay;

  return (
    <div className="space-y-4 py-2">
      <div className="bg-muted/30 p-4 rounded-xl">
        <p className="text-sm font-medium">{risk.riskType}</p>
        <p className="text-xs text-muted-foreground mt-1">{risk.description}</p>
        <p className="text-sm mt-2">Rate: <span className="font-bold">AED {costPerDay.toLocaleString()}/day</span></p>
        {(risk.triggeredDays || 0) > 0 && (
          <p className="text-xs text-red-600 mt-1">
            Previously triggered: {risk.triggeredDays} days (AED {Number(risk.triggeredCost || 0).toLocaleString()})
          </p>
        )}
      </div>
      <div>
        <label className="text-sm font-medium">Delay Days to Add</label>
        <Input
          type="number"
          min={1}
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="mt-1"
          data-testid="input-trigger-days"
        />
      </div>
      <div className="bg-red-50 dark:bg-red-950/20 p-4 rounded-xl border border-red-200 dark:border-red-900/50">
        <p className="text-sm text-red-600 font-medium">Additional Financial Impact</p>
        <p className="text-2xl font-bold text-red-700 dark:text-red-400">AED {totalCost.toLocaleString()}</p>
        <p className="text-xs text-red-500 mt-1">{days} days × AED {costPerDay.toLocaleString()}/day</p>
      </div>
      <Button
        className="w-full"
        variant="destructive"
        onClick={() => onSubmit(days)}
        disabled={isPending || days < 1}
        data-testid="button-confirm-trigger"
      >
        {isPending ? "Recording..." : "Confirm & Record Impact"}
      </Button>
    </div>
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

const penaltySchema = z.object({
  contractorName: z.string().min(1, "Contractor name is required"),
  contractValue: z.string().min(1, "Contract value is required"),
  penaltyRuleType: z.string().min(1, "Rule type is required"),
  penaltyRate: z.string().min(1, "Penalty rate is required"),
  penaltyCap: z.string().optional(),
  gracePeriodDays: z.coerce.number().optional(),
  notes: z.string().optional(),
});

function PenaltyLedgerSection({ projectId, penalties }: { projectId: number; penalties: ContractorPenalty[] }) {
  const [addOpen, setAddOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState<number | null>(null);
  const [updateType, setUpdateType] = useState<string>("");
  const [updateAmount, setUpdateAmount] = useState("");
  const [waiverReason, setWaiverReason] = useState("");
  const [waiverApprover, setWaiverApprover] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createPenalty = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/penalties`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects/:id', projectId] });
      setAddOpen(false);
      toast({ title: "Penalty rule added" });
    },
    onError: (err: Error) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
  });

  const updatePenalty = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PUT", `/api/penalties/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects/:id', projectId] });
      setUpdateOpen(null);
      setUpdateAmount("");
      setWaiverReason("");
      setWaiverApprover("");
      toast({ title: "Penalty updated" });
    },
    onError: (err: Error) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
  });

  const deletePenalty = useMutation({
    mutationFn: async (id: number) => { await apiRequest("DELETE", `/api/penalties/${id}`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects/:id', projectId] });
      toast({ title: "Penalty deleted" });
    },
    onError: (err: Error) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
  });

  const totals = penalties.reduce((acc, p) => ({
    accrued: acc.accrued + parseFloat(p.accruedPenalty || "0"),
    certified: acc.certified + parseFloat(p.certifiedPenalty || "0"),
    recovered: acc.recovered + parseFloat(p.recoveredPenalty || "0"),
    waived: acc.waived + parseFloat(p.waivedPenalty || "0"),
  }), { accrued: 0, certified: 0, recovered: 0, waived: 0 });

  const form = useForm<z.infer<typeof penaltySchema>>({
    resolver: zodResolver(penaltySchema),
    defaultValues: { penaltyRuleType: "per_day", gracePeriodDays: 0 },
  });

  const handleAction = (penaltyId: number, type: string) => {
    setUpdateOpen(penaltyId);
    setUpdateType(type);
    setUpdateAmount("");
    setWaiverReason("");
    setWaiverApprover("");
  };

  const submitAction = (penalty: ContractorPenalty) => {
    const amt = parseFloat(updateAmount) || 0;
    let data: any = {};
    if (updateType === "accrue") data = { accruedPenalty: String(parseFloat(penalty.accruedPenalty || "0") + amt) };
    if (updateType === "certify") data = { certifiedPenalty: String(parseFloat(penalty.certifiedPenalty || "0") + amt), accruedPenalty: String(Math.max(0, parseFloat(penalty.accruedPenalty || "0") - amt)) };
    if (updateType === "recover") data = { recoveredPenalty: String(parseFloat(penalty.recoveredPenalty || "0") + amt) };
    if (updateType === "waive") data = { waivedPenalty: String(parseFloat(penalty.waivedPenalty || "0") + amt), waiverReason, waiverApprovedBy: waiverApprover };
    updatePenalty.mutate({ id: penalty.id, data });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-bold" data-testid="text-penalties-heading">Contractor Penalty Ledger</h2>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="sm" data-testid="button-add-penalty"><Plus className="w-4 h-4 mr-2" /> Add Penalty Rule</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl">
            <DialogHeader><DialogTitle>Add Penalty Rule</DialogTitle></DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit((data) => createPenalty.mutate(data))} className="space-y-4 py-2">
                <FormField control={form.control} name="contractorName" render={({ field }) => (
                  <FormItem><FormLabel>Contractor Name</FormLabel><FormControl><Input placeholder="e.g. ABC Contracting" {...field} data-testid="input-contractor-name" /></FormControl><FormMessage /></FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="contractValue" render={({ field }) => (
                    <FormItem><FormLabel>Contract Value (AED)</FormLabel><FormControl><Input type="number" step="0.01" {...field} data-testid="input-contract-value" /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="penaltyRuleType" render={({ field }) => (
                    <FormItem><FormLabel>Rule Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger data-testid="select-penalty-rule"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="per_day">Per Day</SelectItem>
                          <SelectItem value="percent_per_week">% Per Week</SelectItem>
                          <SelectItem value="milestone">Milestone-based</SelectItem>
                        </SelectContent>
                      </Select><FormMessage />
                    </FormItem>
                  )} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="penaltyRate" render={({ field }) => (
                    <FormItem><FormLabel>Penalty Rate</FormLabel><FormControl><Input type="number" step="0.0001" {...field} data-testid="input-penalty-rate" /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="penaltyCap" render={({ field }) => (
                    <FormItem><FormLabel>Penalty Cap (AED)</FormLabel><FormControl><Input type="number" step="0.01" {...field} data-testid="input-penalty-cap" /></FormControl><FormMessage /></FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="gracePeriodDays" render={({ field }) => (
                  <FormItem><FormLabel>Grace Period (Days)</FormLabel><FormControl><Input type="number" {...field} data-testid="input-grace-period" /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="notes" render={({ field }) => (
                  <FormItem><FormLabel>Notes</FormLabel><FormControl><Textarea {...field} data-testid="input-penalty-notes" /></FormControl><FormMessage /></FormItem>
                )} />
                <Button type="submit" className="w-full" disabled={createPenalty.isPending} data-testid="button-save-penalty">
                  {createPenalty.isPending ? "Saving..." : "Add Penalty Rule"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="rounded-2xl"><CardContent className="p-4 text-center">
          <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Total Accrued</p>
          <p className="text-xl font-bold text-red-600" data-testid="text-total-accrued">AED {totals.accrued.toLocaleString()}</p>
        </CardContent></Card>
        <Card className="rounded-2xl"><CardContent className="p-4 text-center">
          <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Certified</p>
          <p className="text-xl font-bold text-orange-600" data-testid="text-total-certified">AED {totals.certified.toLocaleString()}</p>
        </CardContent></Card>
        <Card className="rounded-2xl"><CardContent className="p-4 text-center">
          <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Recovered</p>
          <p className="text-xl font-bold text-emerald-600" data-testid="text-total-recovered">AED {totals.recovered.toLocaleString()}</p>
        </CardContent></Card>
        <Card className="rounded-2xl"><CardContent className="p-4 text-center">
          <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Waived</p>
          <p className="text-xl font-bold text-blue-600" data-testid="text-total-waived">AED {totals.waived.toLocaleString()}</p>
        </CardContent></Card>
      </div>

      <Card className="rounded-2xl shadow-sm border">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/50 text-muted-foreground text-xs font-semibold uppercase tracking-wider">
                <th className="p-3 border-b">Contractor</th>
                <th className="p-3 border-b">Contract Value</th>
                <th className="p-3 border-b">Rule</th>
                <th className="p-3 border-b">Rate</th>
                <th className="p-3 border-b">Cap</th>
                <th className="p-3 border-b">Grace</th>
                <th className="p-3 border-b">Accrued</th>
                <th className="p-3 border-b">Certified</th>
                <th className="p-3 border-b">Recovered</th>
                <th className="p-3 border-b">Waived</th>
                <th className="p-3 border-b">Status</th>
                <th className="p-3 border-b">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y text-sm">
              {penalties.map((p) => (
                <tr key={p.id} className="hover:bg-muted/20" data-testid={`row-penalty-${p.id}`}>
                  <td className="p-3 font-medium">{p.contractorName}</td>
                  <td className="p-3">AED {Number(p.contractValue).toLocaleString()}</td>
                  <td className="p-3"><Badge variant="outline" className="text-xs">{p.penaltyRuleType === 'per_day' ? 'Per Day' : p.penaltyRuleType === 'percent_per_week' ? '% / Week' : 'Milestone'}</Badge></td>
                  <td className="p-3">{p.penaltyRuleType === 'percent_per_week' || p.penaltyRuleType === 'percentage' ? `${Number(p.penaltyRate) * 100}%` : p.penaltyRate}</td>
                  <td className="p-3">{p.penaltyCap ? `AED ${Number(p.penaltyCap).toLocaleString()}` : '-'}</td>
                  <td className="p-3">{p.gracePeriodDays || 0}d</td>
                  <td className="p-3 font-bold text-red-600">AED {Number(p.accruedPenalty || 0).toLocaleString()}</td>
                  <td className="p-3 text-orange-600">{Number(p.certifiedPenalty || 0).toLocaleString()}</td>
                  <td className="p-3 text-emerald-600">{Number(p.recoveredPenalty || 0).toLocaleString()}</td>
                  <td className="p-3 text-blue-600">{Number(p.waivedPenalty || 0).toLocaleString()}</td>
                  <td className="p-3"><StatusBadge status={p.status} /></td>
                  <td className="p-3">
                    <div className="flex gap-1 flex-wrap">
                      <Button variant="outline" size="sm" className="text-xs h-7 px-2" data-testid={`button-accrue-${p.id}`} onClick={() => handleAction(p.id, "accrue")}>Accrue</Button>
                      <Button variant="outline" size="sm" className="text-xs h-7 px-2" data-testid={`button-certify-${p.id}`} onClick={() => handleAction(p.id, "certify")}>Certify</Button>
                      <Button variant="outline" size="sm" className="text-xs h-7 px-2" data-testid={`button-recover-${p.id}`} onClick={() => handleAction(p.id, "recover")}>Recover</Button>
                      <Button variant="outline" size="sm" className="text-xs h-7 px-2" data-testid={`button-waive-${p.id}`} onClick={() => handleAction(p.id, "waive")}>Waive</Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" data-testid={`button-delete-penalty-${p.id}`}
                        onClick={() => { if (confirm("Delete this penalty?")) deletePenalty.mutate(p.id); }}>
                        <Trash2 className="w-3 h-3 text-destructive" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {penalties.length === 0 && (
                <tr><td colSpan={12} className="p-8 text-center text-muted-foreground">No penalty rules defined. Click "Add Penalty Rule" to add.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {updateOpen !== null && (() => {
        const penalty = penalties.find(p => p.id === updateOpen);
        if (!penalty) return null;
        return (
          <Dialog open={true} onOpenChange={() => setUpdateOpen(null)}>
            <DialogContent className="max-w-sm rounded-2xl">
              <DialogHeader><DialogTitle className="capitalize">{updateType} Penalty - {penalty.contractorName}</DialogTitle></DialogHeader>
              <div className="space-y-4 py-2">
                <div>
                  <label className="text-sm font-medium">Amount (AED)</label>
                  <Input type="number" step="0.01" value={updateAmount} onChange={(e) => setUpdateAmount(e.target.value)} data-testid="input-penalty-amount" className="mt-1" />
                </div>
                {updateType === "waive" && (
                  <>
                    <div>
                      <label className="text-sm font-medium">Waiver Reason</label>
                      <Textarea value={waiverReason} onChange={(e) => setWaiverReason(e.target.value)} data-testid="input-waiver-reason" className="mt-1" />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Approved By</label>
                      <Input value={waiverApprover} onChange={(e) => setWaiverApprover(e.target.value)} data-testid="input-waiver-approver" className="mt-1" />
                    </div>
                  </>
                )}
                <Button className="w-full" disabled={updatePenalty.isPending || !updateAmount} data-testid="button-confirm-penalty-action"
                  onClick={() => submitAction(penalty)}>
                  {updatePenalty.isPending ? "Processing..." : `Confirm ${updateType}`}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        );
      })()}
    </div>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileIcon(mimeType: string | null) {
  if (!mimeType) return <File className="w-5 h-5" />;
  if (mimeType.startsWith("image/")) return <File className="w-5 h-5 text-blue-500" />;
  if (mimeType.includes("pdf")) return <FileText className="w-5 h-5 text-red-500" />;
  if (mimeType.includes("spreadsheet") || mimeType.includes("excel") || mimeType.includes("csv")) return <FileText className="w-5 h-5 text-emerald-500" />;
  if (mimeType.includes("word") || mimeType.includes("document")) return <FileText className="w-5 h-5 text-blue-600" />;
  return <File className="w-5 h-5 text-muted-foreground" />;
}

function AttachmentsSection({ projectId }: { projectId: number }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const { data: attachments, isLoading } = useQuery<ProjectAttachment[]>({
    queryKey: ["/api/projects", projectId, "attachments"],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/attachments`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch attachments");
      return res.json();
    },
  });

  const handleUpload = async (file: globalThis.File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/projects/${projectId}/attachments`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Upload failed");
      }
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "attachments"] });
      toast({ title: "File uploaded", description: `"${file.name}" has been attached.` });
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/attachments/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "attachments"] });
      toast({ title: "Attachment deleted" });
    },
    onError: (err: Error) => {
      toast({ title: "Delete failed", description: err.message, variant: "destructive" });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-bold">Attachments</h2>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            data-testid="input-upload-file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleUpload(file);
            }}
          />
          <Button size="sm" onClick={() => fileInputRef.current?.click()} disabled={uploading} data-testid="button-upload-attachment">
            <Upload className="w-4 h-4 mr-2" />
            {uploading ? "Uploading..." : "Upload File"}
          </Button>
        </div>
      </div>

      <Card className="rounded-2xl shadow-sm border">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 space-y-3">
              {[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : !attachments || attachments.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <Paperclip className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No attachments yet</p>
              <p className="text-sm mt-1">Upload documents, drawings, or other files related to this project.</p>
            </div>
          ) : (
            <div className="divide-y">
              {attachments.map((att) => (
                <div key={att.id} className="flex items-center gap-4 px-5 py-3 hover:bg-muted/30 transition-colors" data-testid={`attachment-row-${att.id}`}>
                  <div className="p-2 bg-muted rounded-lg">
                    {getFileIcon(att.mimeType)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground truncate" data-testid={`text-attachment-name-${att.id}`}>{att.originalName}</p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                      {att.fileSize && <span>{formatFileSize(att.fileSize)}</span>}
                      {att.uploadedByName && <span>by {att.uploadedByName}</span>}
                      {att.createdAt && <span>{format(new Date(att.createdAt), "MMM dd, yyyy HH:mm")}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" asChild data-testid={`button-download-${att.id}`}>
                      <a href={`/api/attachments/${att.id}/download`} target="_blank" rel="noopener noreferrer" title="Download">
                        <Download className="w-4 h-4" />
                      </a>
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(att.id)} disabled={deleteMutation.isPending} data-testid={`button-delete-attachment-${att.id}`} title="Delete">
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">Maximum file size: 25 MB. Supported: PDF, documents, spreadsheets, images, and more.</p>
    </div>
  );
}

function ActivitySection({ projectId }: { projectId: number }) {
  const { data: logs, isLoading } = useQuery<ActivityLog[]>({
    queryKey: ['/api/projects', projectId, 'activity-logs'],
  });

  const getActionIcon = (action: string) => {
    switch (action) {
      case "create": return <Plus className="w-4 h-4" />;
      case "update": return <Pencil className="w-4 h-4" />;
      case "delete": return <Trash2 className="w-4 h-4" />;
      case "field_change": return <FileText className="w-4 h-4" />;
      case "clone": return <Copy className="w-4 h-4" />;
      default: return <Clock className="w-4 h-4" />;
    }
  };

  const getActionColor = (action: string) => {
    switch (action) {
      case "create": return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400";
      case "delete": return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
      case "field_change": return "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400";
      case "clone": return "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const groupByDate = (entries: ActivityLog[]) => {
    const groups: { label: string; items: ActivityLog[] }[] = [];
    const todayItems: ActivityLog[] = [];
    const yesterdayItems: ActivityLog[] = [];
    const olderItems: ActivityLog[] = [];

    for (const entry of entries) {
      const date = new Date(entry.createdAt!);
      if (isToday(date)) todayItems.push(entry);
      else if (isYesterday(date)) yesterdayItems.push(entry);
      else olderItems.push(entry);
    }

    if (todayItems.length > 0) groups.push({ label: "Today", items: todayItems });
    if (yesterdayItems.length > 0) groups.push({ label: "Yesterday", items: yesterdayItems });
    if (olderItems.length > 0) groups.push({ label: "Older", items: olderItems });

    return groups;
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-bold">Activity Log</h2>
        <div className="space-y-3">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-16 w-full" />)}
        </div>
      </div>
    );
  }

  if (!logs || logs.length === 0) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-bold">Activity Log</h2>
        <Card className="rounded-2xl shadow-sm border">
          <CardContent className="p-12 text-center text-muted-foreground">
            <History className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium" data-testid="text-no-activity">No activity recorded yet</p>
            <p className="text-sm mt-1">Changes to this project will appear here.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const groups = groupByDate(logs);

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold">Activity Log</h2>
      <div className="space-y-6">
        {groups.map(group => (
          <div key={group.label}>
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3" data-testid={`text-activity-group-${group.label.toLowerCase()}`}>{group.label}</p>
            <div className="relative pl-6 border-l-2 border-muted space-y-4">
              {group.items.map(entry => (
                <div key={entry.id} className="relative" data-testid={`activity-entry-${entry.id}`}>
                  <div className={`absolute -left-[calc(0.75rem+1px)] top-1 w-6 h-6 rounded-full flex items-center justify-center ${getActionColor(entry.action)}`}>
                    {getActionIcon(entry.action)}
                  </div>
                  <div className="bg-card rounded-xl border p-4 ml-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <Avatar className="w-6 h-6">
                          <AvatarFallback className="text-xs">
                            {(entry.userName || "U").charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-medium text-foreground" data-testid={`text-activity-user-${entry.id}`}>{entry.userName || "System"}</span>
                      </div>
                      <span className="text-xs text-muted-foreground" data-testid={`text-activity-time-${entry.id}`}>
                        {formatDistanceToNow(new Date(entry.createdAt!), { addSuffix: true })}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1" data-testid={`text-activity-details-${entry.id}`}>
                      {entry.details}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CostForecastsSection({ projectId, userRole }: { projectId: number; userRole: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [dismissId, setDismissId] = useState<number | null>(null);
  const [dismissReason, setDismissReason] = useState("");

  const { data: forecasts, isLoading } = useQuery<CostForecast[]>({
    queryKey: ['/api/projects', projectId, 'cost-forecasts'],
  });

  const generateMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/cost-forecasts/generate`);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'cost-forecasts'] });
      toast({ title: "Cost Forecasts Generated", description: `AI identified ${data.length} potential upcoming costs.` });
    },
    onError: () => {
      toast({ title: "Generation Failed", description: "Could not generate cost forecasts. Please try again.", variant: "destructive" });
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("PUT", `/api/cost-forecasts/${id}/approve`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'cost-forecasts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/projects/:id', projectId] });
      queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      toast({ title: "Cost Approved", description: "Cost has been added to Financial Impacts." });
    },
    onError: () => {
      toast({ title: "Approval Failed", description: "Could not approve cost forecast.", variant: "destructive" });
    },
  });

  const dismissMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => {
      const res = await apiRequest("PUT", `/api/cost-forecasts/${id}/dismiss`, { reason });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'cost-forecasts'] });
      setDismissId(null);
      setDismissReason("");
      toast({ title: "Forecast Dismissed" });
    },
  });

  const fmt = (n: string | number) => new Intl.NumberFormat("en-AE", { style: "currency", currency: "AED", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(Number(n));

  const urgencyColor = (u: string) => {
    switch (u) {
      case "Critical": return "bg-red-100 text-red-700 border-red-200";
      case "High": return "bg-orange-100 text-orange-700 border-orange-200";
      case "Medium": return "bg-amber-100 text-amber-700 border-amber-200";
      case "Low": return "bg-blue-100 text-blue-700 border-blue-200";
      default: return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const statusColor = (s: string) => {
    switch (s) {
      case "Approved": return "bg-emerald-100 text-emerald-700 border-emerald-200";
      case "Dismissed": return "bg-slate-100 text-slate-500 border-slate-200";
      default: return "bg-violet-100 text-violet-700 border-violet-200";
    }
  };

  const pendingForecasts = (forecasts || []).filter(f => f.status === "Pending");
  const processedForecasts = (forecasts || []).filter(f => f.status !== "Pending");
  const totalPending = pendingForecasts.reduce((sum, f) => sum + Number(f.estimatedAmount || 0), 0);

  return (
    <div className="space-y-6" data-testid="section-cost-forecasts">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-violet-500" />
            AI Cost Forecasts
          </h3>
          <p className="text-sm text-muted-foreground">Intelligent alerts for upcoming costs due to delays, expiring rentals, licenses, and more.</p>
        </div>
        <Button
          onClick={() => generateMutation.mutate()}
          disabled={generateMutation.isPending}
          className="gap-2"
          data-testid="button-generate-cost-forecasts"
        >
          {generateMutation.isPending ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing...</>
          ) : (
            <><Sparkles className="w-4 h-4" /> Generate AI Forecasts</>
          )}
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
        </div>
      ) : pendingForecasts.length === 0 && processedForecasts.length === 0 ? (
        <div className="text-center py-12 bg-card rounded-2xl border">
          <Sparkles className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
          <p className="text-muted-foreground" data-testid="text-no-cost-forecasts">No cost forecasts yet</p>
          <p className="text-sm text-muted-foreground mt-1">Click "Generate AI Forecasts" to analyze this project for upcoming costs.</p>
        </div>
      ) : (
        <>
          {pendingForecasts.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">
                  Pending Review ({pendingForecasts.length})
                </h4>
                <Badge variant="outline" className="bg-violet-50 text-violet-700 border-violet-200">
                  Total: {fmt(totalPending)}
                </Badge>
              </div>
              {pendingForecasts.map(fc => (
                <Card key={fc.id} className="border-l-4 border-l-violet-500" data-testid={`card-cost-forecast-${fc.id}`}>
                  <CardContent className="p-4">
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                      <div className="flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-foreground">{fc.title}</span>
                          <Badge variant="outline" className={urgencyColor(fc.urgency)} data-testid={`badge-urgency-${fc.id}`}>{fc.urgency}</Badge>
                          <Badge variant="outline" className="bg-slate-50 text-slate-600 border-slate-200">{fc.costType}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">{fc.description}</p>
                        <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <DollarSign className="w-3 h-3" />
                            <strong className="text-foreground">{fmt(fc.estimatedAmount)}</strong>
                          </span>
                          {fc.triggerDate && (
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              Trigger: {format(new Date(fc.triggerDate), "dd MMM yyyy")}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="default"
                          className="gap-1 bg-emerald-600 hover:bg-emerald-700"
                          onClick={() => approveMutation.mutate(fc.id)}
                          disabled={approveMutation.isPending}
                          data-testid={`button-approve-forecast-${fc.id}`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1 text-red-600 hover:bg-red-50"
                          onClick={() => setDismissId(fc.id)}
                          data-testid={`button-dismiss-forecast-${fc.id}`}
                        >
                          <XCircle className="w-3.5 h-3.5" /> Dismiss
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {processedForecasts.length > 0 && (
            <div className="space-y-3">
              <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">
                Processed ({processedForecasts.length})
              </h4>
              {processedForecasts.map(fc => (
                <Card key={fc.id} className={`opacity-75 ${fc.status === "Approved" ? "border-l-4 border-l-emerald-400" : "border-l-4 border-l-slate-300"}`} data-testid={`card-cost-forecast-processed-${fc.id}`}>
                  <CardContent className="p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-sm">{fc.title}</span>
                          <Badge variant="outline" className={statusColor(fc.status)}>{fc.status}</Badge>
                          <Badge variant="outline" className="text-xs">{fc.costType}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{fmt(fc.estimatedAmount)}</p>
                        {fc.status === "Approved" && fc.approvedByName && (
                          <p className="text-xs text-emerald-600">Approved by {fc.approvedByName} → Added to Financial Impacts</p>
                        )}
                        {fc.status === "Dismissed" && fc.dismissedReason && (
                          <p className="text-xs text-slate-500">Reason: {fc.dismissedReason}</p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      <Dialog open={dismissId !== null} onOpenChange={(o) => { if (!o) { setDismissId(null); setDismissReason(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Dismiss Cost Forecast</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Reason (optional)</label>
              <Textarea
                value={dismissReason}
                onChange={(e) => setDismissReason(e.target.value)}
                placeholder="Why is this cost not applicable?"
                className="mt-1"
                data-testid="input-dismiss-reason"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => { setDismissId(null); setDismissReason(""); }} data-testid="button-cancel-dismiss">Cancel</Button>
              <Button
                variant="destructive"
                onClick={() => dismissId && dismissMutation.mutate({ id: dismissId, reason: dismissReason })}
                disabled={dismissMutation.isPending}
                data-testid="button-confirm-dismiss"
              >
                {dismissMutation.isPending ? "Dismissing..." : "Dismiss Forecast"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ChangeRequestsSection({ projectId, userRole }: { projectId: number; userRole: string }) {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [detailCr, setDetailCr] = useState<ChangeRequest | null>(null);
  const [approveAction, setApproveAction] = useState<{ id: number; status: string } | null>(null);
  const [approverNotes, setApproverNotes] = useState("");
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formType, setFormType] = useState("Scope");
  const [formPriority, setFormPriority] = useState("Medium");
  const [formCost, setFormCost] = useState("");
  const [formDays, setFormDays] = useState("");
  const [formJustification, setFormJustification] = useState("");

  const canApprove = userRole === "admin" || userRole === "pmo_manager";
  const isAdmin = userRole === "admin";

  const { data: crs = [], isLoading } = useQuery<ChangeRequest[]>({
    queryKey: ['/api/projects', projectId, 'change-requests'],
    queryFn: () => fetch(`/api/projects/${projectId}/change-requests`, { credentials: 'include' }).then(r => r.json()),
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", `/api/projects/${projectId}/change-requests`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'change-requests'] });
      setCreateOpen(false);
      resetForm();
    },
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, status, approverNotes }: { id: number; status: string; approverNotes: string }) =>
      apiRequest("PUT", `/api/change-requests/${id}/approve`, { status, approverNotes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'change-requests'] });
      setApproveAction(null);
      setApproverNotes("");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/change-requests/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'change-requests'] });
      setDeleteId(null);
    },
  });

  function resetForm() {
    setFormTitle(""); setFormDesc(""); setFormType("Scope"); setFormPriority("Medium");
    setFormCost(""); setFormDays(""); setFormJustification("");
  }

  const statusColors: Record<string, string> = {
    Draft: "bg-slate-100 text-slate-700",
    Submitted: "bg-blue-100 text-blue-700",
    "Under Review": "bg-amber-100 text-amber-700",
    Approved: "bg-emerald-100 text-emerald-700",
    Rejected: "bg-red-100 text-red-700",
    Implemented: "bg-violet-100 text-violet-700",
  };

  const typeColors: Record<string, string> = {
    Scope: "bg-purple-100 text-purple-700",
    Budget: "bg-green-100 text-green-700",
    Schedule: "bg-blue-100 text-blue-700",
    Resource: "bg-orange-100 text-orange-700",
  };

  if (isLoading) return <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-12 w-full" />)}</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold" data-testid="text-change-requests-title">Change Requests</h3>
        <Dialog open={createOpen} onOpenChange={(o) => { setCreateOpen(o); if (!o) resetForm(); }}>
          <DialogTrigger asChild>
            <Button size="sm" data-testid="button-new-change-request"><Plus className="w-4 h-4 mr-1" /> New Change Request</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>New Change Request</DialogTitle>
              <DialogDescription>Submit a change request for this project</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Title</Label>
                <Input value={formTitle} onChange={e => setFormTitle(e.target.value)} placeholder="Change request title" data-testid="input-cr-title" />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea value={formDesc} onChange={e => setFormDesc(e.target.value)} placeholder="Describe the change" data-testid="input-cr-description" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Type</Label>
                  <Select value={formType} onValueChange={setFormType}>
                    <SelectTrigger data-testid="select-cr-type"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {["Scope", "Budget", "Schedule", "Resource"].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Priority</Label>
                  <Select value={formPriority} onValueChange={setFormPriority}>
                    <SelectTrigger data-testid="select-cr-priority"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {["Critical", "High", "Medium", "Low"].map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Cost Impact (AED)</Label>
                  <Input type="number" value={formCost} onChange={e => setFormCost(e.target.value)} placeholder="0.00" data-testid="input-cr-cost" />
                </div>
                <div>
                  <Label>Schedule Impact (days)</Label>
                  <Input type="number" value={formDays} onChange={e => setFormDays(e.target.value)} placeholder="0" data-testid="input-cr-days" />
                </div>
              </div>
              <div>
                <Label>Justification</Label>
                <Textarea value={formJustification} onChange={e => setFormJustification(e.target.value)} placeholder="Why is this change needed?" data-testid="input-cr-justification" />
              </div>
            </div>
            <DialogFooter>
              <Button
                onClick={() => createMutation.mutate({
                  title: formTitle, description: formDesc, changeType: formType,
                  priority: formPriority, impactOnCost: formCost || null, impactOnScheduleDays: formDays ? parseInt(formDays) : null,
                  justification: formJustification || null,
                })}
                disabled={!formTitle || !formDesc || createMutation.isPending}
                data-testid="button-submit-cr"
              >
                {createMutation.isPending ? "Submitting..." : "Submit"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {crs.length === 0 ? (
        <div className="text-center py-12 bg-card rounded-xl border">
          <GitPullRequest className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
          <p className="text-muted-foreground" data-testid="text-no-change-requests">No change requests for this project</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="pb-2 font-medium">Title</th>
                <th className="pb-2 font-medium">Type</th>
                <th className="pb-2 font-medium">Status</th>
                <th className="pb-2 font-medium">Priority</th>
                <th className="pb-2 font-medium">Cost Impact</th>
                <th className="pb-2 font-medium">Schedule</th>
                <th className="pb-2 font-medium">Requested By</th>
                <th className="pb-2 font-medium">Date</th>
                <th className="pb-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {crs.map(cr => (
                <tr key={cr.id} className="border-b hover:bg-muted/30 cursor-pointer" onClick={() => setDetailCr(cr)} data-testid={`row-cr-${cr.id}`}>
                  <td className="py-3 font-medium max-w-[200px] truncate">{cr.title}</td>
                  <td className="py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${typeColors[cr.changeType] || ""}`}>{cr.changeType}</span></td>
                  <td className="py-3"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[cr.status] || ""}`}>{cr.status}</span></td>
                  <td className="py-3"><PriorityBadge priority={cr.priority} /></td>
                  <td className="py-3">{cr.impactOnCost ? `AED ${parseFloat(cr.impactOnCost).toLocaleString()}` : "—"}</td>
                  <td className="py-3">{cr.impactOnScheduleDays ? `${cr.impactOnScheduleDays}d` : "—"}</td>
                  <td className="py-3 text-muted-foreground">{cr.requestedByName || "—"}</td>
                  <td className="py-3 text-muted-foreground text-xs">{cr.createdAt ? format(new Date(cr.createdAt), 'MMM dd, yyyy') : ""}</td>
                  <td className="py-3" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center gap-1">
                      {canApprove && (cr.status === "Submitted" || cr.status === "Under Review") && (
                        <>
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-emerald-600" onClick={() => setApproveAction({ id: cr.id, status: "Approved" })} data-testid={`button-approve-cr-${cr.id}`}><Check className="w-3.5 h-3.5" /></Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-red-600" onClick={() => setApproveAction({ id: cr.id, status: "Rejected" })} data-testid={`button-reject-cr-${cr.id}`}><Ban className="w-3.5 h-3.5" /></Button>
                        </>
                      )}
                      {isAdmin && (
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => setDeleteId(cr.id)} data-testid={`button-delete-cr-${cr.id}`}><Trash2 className="w-3.5 h-3.5" /></Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={!!detailCr} onOpenChange={(o) => { if (!o) setDetailCr(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{detailCr?.title}</DialogTitle>
            <DialogDescription>Change Request Details</DialogDescription>
          </DialogHeader>
          {detailCr && (
            <div className="space-y-3 text-sm">
              <div className="flex gap-2 flex-wrap">
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${typeColors[detailCr.changeType] || ""}`}>{detailCr.changeType}</span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[detailCr.status] || ""}`}>{detailCr.status}</span>
                <PriorityBadge priority={detailCr.priority} />
              </div>
              <div><span className="font-medium text-muted-foreground">Description:</span><p className="mt-1">{detailCr.description}</p></div>
              {detailCr.justification && <div><span className="font-medium text-muted-foreground">Justification:</span><p className="mt-1">{detailCr.justification}</p></div>}
              <div className="grid grid-cols-2 gap-4">
                <div><span className="font-medium text-muted-foreground">Cost Impact:</span><p>{detailCr.impactOnCost ? `AED ${parseFloat(detailCr.impactOnCost).toLocaleString()}` : "N/A"}</p></div>
                <div><span className="font-medium text-muted-foreground">Schedule Impact:</span><p>{detailCr.impactOnScheduleDays ? `${detailCr.impactOnScheduleDays} days` : "N/A"}</p></div>
              </div>
              <div><span className="font-medium text-muted-foreground">Requested By:</span> {detailCr.requestedByName || detailCr.requestedBy}</div>
              {detailCr.approvedByName && (
                <div className="border-t pt-3 mt-3">
                  <p className="font-medium text-muted-foreground mb-1">{detailCr.status === "Approved" ? "Approved" : "Reviewed"} by {detailCr.approvedByName}</p>
                  {detailCr.approverNotes && <p className="text-muted-foreground italic">"{detailCr.approverNotes}"</p>}
                  {detailCr.approvedAt && <p className="text-xs text-muted-foreground mt-1">{format(new Date(detailCr.approvedAt), 'MMM dd, yyyy HH:mm')}</p>}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!approveAction} onOpenChange={(o) => { if (!o) { setApproveAction(null); setApproverNotes(""); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{approveAction?.status === "Approved" ? "Approve" : "Reject"} Change Request</DialogTitle>
          </DialogHeader>
          <div>
            <Label>Notes (optional)</Label>
            <Textarea value={approverNotes} onChange={e => setApproverNotes(e.target.value)} placeholder="Add your notes..." data-testid="input-approver-notes" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setApproveAction(null); setApproverNotes(""); }}>Cancel</Button>
            <Button
              variant={approveAction?.status === "Approved" ? "default" : "destructive"}
              onClick={() => approveAction && approveMutation.mutate({ id: approveAction.id, status: approveAction.status, approverNotes })}
              disabled={approveMutation.isPending}
              data-testid="button-confirm-approve"
            >
              {approveMutation.isPending ? "Processing..." : approveAction?.status === "Approved" ? "Approve" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteId} onOpenChange={(o) => { if (!o) setDeleteId(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Change Request</DialogTitle>
            <DialogDescription>This action cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteId && deleteMutation.mutate(deleteId)} disabled={deleteMutation.isPending} data-testid="button-confirm-delete-cr">
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
