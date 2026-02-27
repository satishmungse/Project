import { useState } from "react";
import { useStakeholders, useCreateStakeholder, useUpdateStakeholder, useDeleteStakeholder } from "@/hooks/use-stakeholders";
import { Plus, Search, Building, Mail, Phone, Pencil, Trash2, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const stakeholderSchema = z.object({
  name: z.string().min(1, "Name is required"),
  role: z.string().min(1, "Role is required"),
  type: z.string().min(1, "Type is required"),
  department: z.string().optional(),
  email: z.string().email("Invalid email").optional().or(z.literal('')),
  phone: z.string().optional(),
});

export default function Stakeholders() {
  const { data: stakeholders, isLoading } = useStakeholders();
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const { mutate: createStakeholder, isPending: isCreating } = useCreateStakeholder();
  const { mutate: updateStakeholder, isPending: isUpdating } = useUpdateStakeholder();
  const { mutate: deleteStakeholder } = useDeleteStakeholder();
  const { toast } = useToast();

  const filtered = stakeholders?.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.role.toLowerCase().includes(search.toLowerCase()) ||
    (s.department || '').toLowerCase().includes(search.toLowerCase())
  );

  const editingStakeholder = stakeholders?.find(s => s.id === editingId);

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground">Stakeholders</h1>
          <p className="text-muted-foreground mt-1">Directory of project sponsors, owners, contractors, and vendors.</p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            data-testid="button-export-csv"
            onClick={() => {
              if (!stakeholders || stakeholders.length === 0) return;
              const escape = (val: string) => {
                if (val.includes(",") || val.includes('"') || val.includes("\n")) {
                  return '"' + val.replace(/"/g, '""') + '"';
                }
                return val;
              };
              const headers = ["Name", "Role", "Type", "Email", "Phone", "Department"];
              const rows = stakeholders.map(s => [
                s.name,
                s.role,
                s.type,
                s.email || "",
                s.phone || "",
                s.department || "",
              ]);
              const csvContent = [headers.map(escape).join(","), ...rows.map(r => r.map(escape).join(","))].join("\n");
              const bom = "\uFEFF";
              const blob = new Blob([bom + csvContent], { type: "text/csv;charset=utf-8;" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `stakeholders_${new Date().toISOString().split("T")[0]}.csv`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            disabled={!stakeholders || stakeholders.length === 0}
          >
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button className="rounded-xl px-6" data-testid="button-add-stakeholder">
                <Plus className="w-4 h-4 mr-2" /> Add Stakeholder
              </Button>
            </DialogTrigger>
          <DialogContent className="max-w-md rounded-2xl">
            <DialogHeader><DialogTitle className="text-2xl font-bold">New Stakeholder</DialogTitle></DialogHeader>
            <StakeholderForm
              onSubmit={(data) => {
                createStakeholder(data as any, {
                  onSuccess: () => { setCreateOpen(false); toast({ title: "Stakeholder created" }); },
                  onError: (err) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
                });
              }}
              isPending={isCreating}
            />
          </DialogContent>
        </Dialog>
        </div>
      </div>

      <div className="bg-card rounded-2xl border shadow-sm p-2 flex items-center gap-2 max-w-md">
        <Search className="w-5 h-5 text-muted-foreground ml-2" />
        <Input
          placeholder="Search by name, role, or department..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 px-2"
          data-testid="input-search-stakeholders"
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-48 rounded-2xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filtered?.map(st => (
            <Card key={st.id} className="rounded-2xl shadow-sm hover:shadow-lg transition-shadow border-border/50">
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xl">
                    {st.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex items-center gap-1">
                    <Badge variant={st.type === 'Internal' ? 'default' : 'secondary'} className="px-2 py-0.5 text-[10px] uppercase tracking-wider font-bold">
                      {st.type}
                    </Badge>
                  </div>
                </div>

                <h3 className="font-bold text-lg leading-tight mb-1 truncate" title={st.name}>{st.name}</h3>
                <p className="text-sm text-primary font-semibold mb-4 truncate">{st.role}</p>

                <div className="space-y-2.5 text-sm text-muted-foreground">
                  {st.department && (
                    <div className="flex items-center gap-3">
                      <Building className="w-4 h-4 text-foreground/40" />
                      <span className="truncate">{st.department}</span>
                    </div>
                  )}
                  {st.email && (
                    <div className="flex items-center gap-3">
                      <Mail className="w-4 h-4 text-foreground/40" />
                      <span className="truncate">{st.email}</span>
                    </div>
                  )}
                  {st.phone && (
                    <div className="flex items-center gap-3">
                      <Phone className="w-4 h-4 text-foreground/40" />
                      <span className="truncate">{st.phone}</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-4 border-t flex gap-2">
                  <Button variant="outline" size="sm" className="flex-1" data-testid={`button-edit-stakeholder-${st.id}`}
                    onClick={() => setEditingId(st.id)}>
                    <Pencil className="w-3 h-3 mr-1" /> Edit
                  </Button>
                  <Button variant="outline" size="sm" className="text-destructive" data-testid={`button-delete-stakeholder-${st.id}`}
                    onClick={() => {
                      if (confirm(`Delete stakeholder "${st.name}"?`)) {
                        deleteStakeholder(st.id, {
                          onSuccess: () => toast({ title: "Stakeholder deleted" }),
                          onError: (err) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
                        });
                      }
                    }}>
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {filtered?.length === 0 && (
            <div className="col-span-full py-12 text-center text-muted-foreground bg-accent/20 rounded-2xl border border-dashed">
              No stakeholders found matching "{search}"
            </div>
          )}
        </div>
      )}

      {editingStakeholder && (
        <Dialog open={!!editingId} onOpenChange={(open) => { if (!open) setEditingId(null); }}>
          <DialogContent className="max-w-md rounded-2xl">
            <DialogHeader><DialogTitle className="text-2xl font-bold">Edit Stakeholder</DialogTitle></DialogHeader>
            <StakeholderForm
              defaultValues={{
                name: editingStakeholder.name,
                role: editingStakeholder.role,
                type: editingStakeholder.type,
                department: editingStakeholder.department || '',
                email: editingStakeholder.email || '',
                phone: editingStakeholder.phone || '',
              }}
              onSubmit={(data) => {
                updateStakeholder({ id: editingId!, updates: data as any }, {
                  onSuccess: () => { setEditingId(null); toast({ title: "Stakeholder updated" }); },
                  onError: (err) => toast({ title: "Failed", description: err.message, variant: "destructive" }),
                });
              }}
              isPending={isUpdating}
              isEdit
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function StakeholderForm({ defaultValues, onSubmit, isPending, isEdit }: any) {
  const form = useForm<z.infer<typeof stakeholderSchema>>({
    resolver: zodResolver(stakeholderSchema),
    defaultValues: defaultValues || { type: "Internal" },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
        <FormField control={form.control} name="name" render={({ field }) => (
          <FormItem><FormLabel>Full Name / Company</FormLabel><FormControl><Input placeholder="Ahmed Al Mansouri" {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <div className="grid grid-cols-2 gap-4">
          <FormField control={form.control} name="role" render={({ field }) => (
            <FormItem><FormLabel>Role</FormLabel><FormControl><Input placeholder="Project Manager" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="type" render={({ field }) => (
            <FormItem><FormLabel>Type</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                <SelectContent>
                  <SelectItem value="Internal">Internal</SelectItem>
                  <SelectItem value="External">External</SelectItem>
                  <SelectItem value="Contractor">Contractor</SelectItem>
                  <SelectItem value="Consultant">Consultant</SelectItem>
                </SelectContent>
              </Select><FormMessage />
            </FormItem>
          )} />
        </div>
        <FormField control={form.control} name="department" render={({ field }) => (
          <FormItem><FormLabel>Department</FormLabel><FormControl><Input placeholder="PMO, IT, Finance, Procurement..." {...field} /></FormControl><FormMessage /></FormItem>
        )} />
        <div className="grid grid-cols-2 gap-4">
          <FormField control={form.control} name="email" render={({ field }) => (
            <FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" placeholder="email@company.ae" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="phone" render={({ field }) => (
            <FormItem><FormLabel>Phone</FormLabel><FormControl><Input placeholder="+971 50..." {...field} /></FormControl><FormMessage /></FormItem>
          )} />
        </div>
        <Button type="submit" className="w-full mt-4" disabled={isPending} data-testid="button-save-stakeholder">
          {isPending ? "Saving..." : (isEdit ? "Update Stakeholder" : "Save Stakeholder")}
        </Button>
      </form>
    </Form>
  );
}
