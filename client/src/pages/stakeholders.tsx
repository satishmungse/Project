import { useState } from "react";
import { useStakeholders, useCreateStakeholder } from "@/hooks/use-stakeholders";
import { Plus, Search, Building, Mail, Phone, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const createSchema = z.object({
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
  const [open, setOpen] = useState(false);
  const { mutate: createStakeholder, isPending } = useCreateStakeholder();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof createSchema>>({
    resolver: zodResolver(createSchema),
    defaultValues: { type: "Internal" }
  });

  const onSubmit = (data: z.infer<typeof createSchema>) => {
    createStakeholder(data as any, {
      onSuccess: () => {
        setOpen(false);
        form.reset();
        toast({ title: "Stakeholder created successfully" });
      },
      onError: (err) => toast({ title: "Failed to create", description: err.message, variant: "destructive" })
    });
  };

  const filtered = stakeholders?.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase()) || 
    s.role.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground">Stakeholders</h1>
          <p className="text-muted-foreground mt-1">Directory of project sponsors, owners, and contractors.</p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="rounded-xl px-6 hover-elevate">
              <Plus className="w-4 h-4 mr-2" />
              Add Stakeholder
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-display">New Stakeholder</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem><FormLabel>Full Name / Company</FormLabel><FormControl><Input placeholder="Acme Corp" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="role" render={({ field }) => (
                    <FormItem><FormLabel>Role</FormLabel><FormControl><Input placeholder="Contractor" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="type" render={({ field }) => (
                    <FormItem><FormLabel>Type</FormLabel>
                      <FormControl>
                        <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" {...field}>
                          <option value="Internal">Internal</option>
                          <option value="External">External</option>
                          <option value="Contractor">Contractor</option>
                          <option value="Consultant">Consultant</option>
                        </select>
                      </FormControl><FormMessage />
                    </FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="department" render={({ field }) => (
                  <FormItem><FormLabel>Department</FormLabel><FormControl><Input placeholder="Engineering" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="email" render={({ field }) => (
                    <FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" placeholder="email@example.com" {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name="phone" render={({ field }) => (
                    <FormItem><FormLabel>Phone</FormLabel><FormControl><Input placeholder="+971 50..." {...field} /></FormControl><FormMessage /></FormItem>
                  )} />
                </div>
                <Button type="submit" className="w-full mt-4" disabled={isPending}>{isPending ? "Saving..." : "Save Stakeholder"}</Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-card rounded-2xl border shadow-sm p-2 flex items-center gap-2 max-w-md">
        <Search className="w-5 h-5 text-muted-foreground ml-2" />
        <Input 
          placeholder="Search by name or role..." 
          value={search} 
          onChange={e => setSearch(e.target.value)}
          className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 px-2"
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-48 rounded-2xl" />)}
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
                  <Badge variant={st.type === 'Internal' ? 'default' : 'secondary'} className="px-2 py-0.5 text-[10px] uppercase tracking-wider font-bold">
                    {st.type}
                  </Badge>
                </div>
                
                <h3 className="font-display font-bold text-lg leading-tight mb-1 truncate" title={st.name}>{st.name}</h3>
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
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
