import { useState, Fragment } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Shield, Users, Activity, Search, Filter, UserPlus, Mail, User, Lock, Check, X, FileText, Plus, Trash2, Database, AlertTriangle, Pencil, KeyRound, Settings, Bell, BellOff, Download } from "lucide-react";
import { format } from "date-fns";
import type { UserWithRole, AppRole, ActivityLog, ProjectTemplate } from "@shared/schema";

const DEFAULT_ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  pmo_manager: "PMO Manager",
  project_manager: "Project Manager",
  viewer: "Viewer",
};

const DEFAULT_ROLE_COLORS: Record<string, string> = {
  admin: "bg-red-100 text-red-800 border-red-200",
  pmo_manager: "bg-blue-100 text-blue-800 border-blue-200",
  project_manager: "bg-emerald-100 text-emerald-800 border-emerald-200",
  viewer: "bg-slate-100 text-slate-600 border-slate-200",
};

const CUSTOM_ROLE_COLORS = [
  "bg-purple-100 text-purple-800 border-purple-200",
  "bg-orange-100 text-orange-800 border-orange-200",
  "bg-teal-100 text-teal-800 border-teal-200",
  "bg-pink-100 text-pink-800 border-pink-200",
  "bg-cyan-100 text-cyan-800 border-cyan-200",
  "bg-yellow-100 text-yellow-800 border-yellow-200",
];

interface CustomRole {
  id: number;
  name: string;
  displayName: string;
  description: string | null;
  isSystem: boolean;
}

interface PermissionsData {
  permissions: string[];
  roles: CustomRole[];
  matrix: Record<string, Record<string, boolean>>;
}

function getRoleColor(roleName: string, index?: number): string {
  return DEFAULT_ROLE_COLORS[roleName] || CUSTOM_ROLE_COLORS[(index || 0) % CUSTOM_ROLE_COLORS.length];
}

function getRoleLabel(roleName: string, roles?: CustomRole[]): string {
  if (DEFAULT_ROLE_LABELS[roleName]) return DEFAULT_ROLE_LABELS[roleName];
  const found = roles?.find(r => r.name === roleName);
  return found?.displayName || roleName;
}

function getInitials(firstName: string | null, lastName: string | null, email: string | null): string {
  if (firstName && lastName) return `${firstName[0]}${lastName[0]}`.toUpperCase();
  if (firstName) return firstName[0].toUpperCase();
  if (email) return email[0].toUpperCase();
  return "U";
}

export default function Admin() {
  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col gap-1">
        <h1 data-testid="text-admin-title" className="text-2xl md:text-3xl font-display font-bold text-foreground tracking-tight">
          Admin Panel
        </h1>
        <p className="text-sm text-muted-foreground">Manage users, roles, and view system activity.</p>
      </div>

      <Tabs defaultValue="users">
        <TabsList data-testid="tabs-admin">
          <TabsTrigger value="users" data-testid="tab-users">
            <Users className="w-4 h-4 mr-2" />
            Users
          </TabsTrigger>
          <TabsTrigger value="access" data-testid="tab-access">
            <Lock className="w-4 h-4 mr-2" />
            Access Control
          </TabsTrigger>
          <TabsTrigger value="activity" data-testid="tab-activity">
            <Activity className="w-4 h-4 mr-2" />
            Activity Logs
          </TabsTrigger>
          <TabsTrigger value="templates" data-testid="tab-templates">
            <FileText className="w-4 h-4 mr-2" />
            Templates
          </TabsTrigger>
          <TabsTrigger value="data" data-testid="tab-data">
            <Database className="w-4 h-4 mr-2" />
            Data Management
          </TabsTrigger>
          <TabsTrigger value="settings" data-testid="tab-settings">
            <Settings className="w-4 h-4 mr-2" />
            Settings
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-6">
          <UserManagement />
        </TabsContent>
        <TabsContent value="access" className="mt-6">
          <AccessControlMatrix />
        </TabsContent>
        <TabsContent value="activity" className="mt-6">
          <ActivityLogs />
        </TabsContent>
        <TabsContent value="templates" className="mt-6">
          <TemplateManagement />
        </TabsContent>
        <TabsContent value="data" className="mt-6">
          <DataManagement />
        </TabsContent>
        <TabsContent value="settings" className="mt-6">
          <SystemSettings />
        </TabsContent>
      </Tabs>
    </div>
  );
}

const PERMISSION_LABELS: Record<string, { category: string; label: string }> = {
  "projects.view": { category: "Projects", label: "View all projects & details" },
  "projects.create": { category: "Projects", label: "Create new projects" },
  "projects.edit": { category: "Projects", label: "Edit project details" },
  "projects.delete": { category: "Projects", label: "Delete projects" },
  "stages.view": { category: "Stages & SLA", label: "View project stages" },
  "stages.create": { category: "Stages & SLA", label: "Add stages" },
  "stages.edit": { category: "Stages & SLA", label: "Edit stages" },
  "stages.delete": { category: "Stages & SLA", label: "Delete stages" },
  "stages.delay_attribution": { category: "Stages & SLA", label: "Record delay attribution" },
  "stakeholders.view": { category: "Stakeholders", label: "View stakeholders" },
  "stakeholders.create": { category: "Stakeholders", label: "Create stakeholders" },
  "stakeholders.edit": { category: "Stakeholders", label: "Edit stakeholders" },
  "stakeholders.delete": { category: "Stakeholders", label: "Delete stakeholders" },
  "stakeholders.assign": { category: "Stakeholders", label: "Assign to projects" },
  "financials.view": { category: "Financial Impacts", label: "View financial data" },
  "financials.create": { category: "Financial Impacts", label: "Add financial impacts" },
  "alerts.view": { category: "Alerts", label: "View alerts" },
  "alerts.resolve": { category: "Alerts", label: "Resolve alerts" },
  "comments.view": { category: "Comments", label: "View comments" },
  "comments.create": { category: "Comments", label: "Add comments" },
  "comments.delete_any": { category: "Comments", label: "Delete any comment" },
  "risks.view": { category: "Risks", label: "View risks" },
  "risks.create": { category: "Risks", label: "Create risks" },
  "risks.edit": { category: "Risks", label: "Edit risks" },
  "risks.delete": { category: "Risks", label: "Delete risks" },
  "penalties.view": { category: "Penalties", label: "View penalties" },
  "penalties.create": { category: "Penalties", label: "Create penalties" },
  "penalties.edit": { category: "Penalties", label: "Edit penalties" },
  "change_requests.view": { category: "Change Requests", label: "View change requests" },
  "change_requests.create": { category: "Change Requests", label: "Create change requests" },
  "change_requests.approve": { category: "Change Requests", label: "Approve/reject change requests" },
  "admin.view": { category: "Administration", label: "View admin panel" },
  "admin.users": { category: "Administration", label: "Manage users" },
  "admin.roles": { category: "Administration", label: "Manage roles & permissions" },
  "admin.activity_logs": { category: "Administration", label: "View activity logs" },
};

function groupPermissions(permissions: string[]) {
  const grouped: Record<string, { perm: string; label: string }[]> = {};
  for (const p of permissions) {
    const info = PERMISSION_LABELS[p] || { category: "Other", label: p };
    if (!grouped[info.category]) grouped[info.category] = [];
    grouped[info.category].push({ perm: p, label: info.label });
  }
  return grouped;
}

function AccessControlMatrix() {
  const { toast } = useToast();
  const { data: permData, isLoading } = useQuery<PermissionsData>({ queryKey: ["/api/admin/permissions"] });
  const { data: roles } = useQuery<CustomRole[]>({ queryKey: ["/api/admin/roles"] });

  const [editingMatrix, setEditingMatrix] = useState<Record<string, Record<string, boolean>>>({});
  const [hasChanges, setHasChanges] = useState<Record<string, boolean>>({});
  const [createRoleOpen, setCreateRoleOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDisplayName, setNewRoleDisplayName] = useState("");
  const [newRoleDescription, setNewRoleDescription] = useState("");

  const saveMutation = useMutation({
    mutationFn: async ({ role, perms }: { role: string; perms: Record<string, boolean> }) => {
      const permissions = Object.entries(perms).map(([permission, allowed]) => ({ permission, allowed }));
      await apiRequest("PUT", `/api/admin/permissions/${role}`, { permissions });
    },
    onSuccess: (_, { role }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/permissions"] });
      setHasChanges(prev => ({ ...prev, [role]: false }));
      toast({ title: "Permissions saved" });
    },
    onError: (err: any) => {
      toast({ title: "Failed to save permissions", description: err.message, variant: "destructive" });
    },
  });

  const createRoleMutation = useMutation({
    mutationFn: async (data: { name: string; displayName: string; description: string }) => {
      const res = await apiRequest("POST", "/api/admin/roles", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/roles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/permissions"] });
      setCreateRoleOpen(false);
      setNewRoleName("");
      setNewRoleDisplayName("");
      setNewRoleDescription("");
      toast({ title: "Role created successfully" });
    },
    onError: (err: any) => {
      toast({ title: "Failed to create role", description: err.message, variant: "destructive" });
    },
  });

  const deleteRoleMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/roles/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/roles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/permissions"] });
      toast({ title: "Role deleted" });
    },
    onError: (err: any) => {
      toast({ title: "Failed to delete role", description: err.message, variant: "destructive" });
    },
  });

  if (isLoading || !permData) {
    return <Card><CardContent className="p-6"><Skeleton className="h-96 w-full" /></CardContent></Card>;
  }

  const currentMatrix = { ...permData.matrix, ...editingMatrix };
  const grouped = groupPermissions(permData.permissions);

  function togglePermission(role: string, perm: string) {
    if (role === "admin") return;
    const current = currentMatrix[role]?.[perm] ?? false;
    const newVal = !current;
    setEditingMatrix(prev => ({
      ...prev,
      [role]: { ...(prev[role] || permData.matrix[role] || {}), [perm]: newVal },
    }));
    setHasChanges(prev => ({ ...prev, [role]: true }));
  }

  function saveRole(roleName: string) {
    const perms = { ...(permData.matrix[roleName] || {}), ...(editingMatrix[roleName] || {}) };
    saveMutation.mutate({ role: roleName, perms });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle className="font-display flex items-center gap-2 text-foreground">
                <Lock className="w-5 h-5 text-primary" />
                Role-Based Access Control
              </CardTitle>
              <CardDescription>
                Manage roles and edit permissions. Click checkmarks to toggle access. Admin role always has full access.
              </CardDescription>
            </div>
            <Button onClick={() => setCreateRoleOpen(true)} size="sm" data-testid="button-create-role">
              <Plus className="w-4 h-4 mr-1" />
              Create Role
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex flex-wrap gap-3">
            {permData.roles.map((role, i) => (
              <div key={role.id} className="flex items-center gap-2" data-testid={`badge-role-${role.name}`}>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${getRoleColor(role.name, i)}`}>
                  {role.displayName}
                  {role.isSystem && <Lock className="w-3 h-3" />}
                </span>
                {!role.isSystem && (
                  <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => deleteRoleMutation.mutate(role.id)} data-testid={`button-delete-role-${role.name}`}>
                    <Trash2 className="w-3 h-3" />
                  </Button>
                )}
                {hasChanges[role.name] && role.name !== "admin" && (
                  <Button size="sm" variant="default" className="h-6 text-xs px-2" onClick={() => saveRole(role.name)} disabled={saveMutation.isPending} data-testid={`button-save-perms-${role.name}`}>
                    Save
                  </Button>
                )}
              </div>
            ))}
          </div>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-foreground font-semibold min-w-[240px]">Permission</TableHead>
                  {permData.roles.map((role, i) => (
                    <TableHead key={role.name} className="text-center font-semibold">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${getRoleColor(role.name, i)}`}>
                        {role.displayName}
                      </span>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {Object.entries(grouped).map(([category, perms]) => (
                  <Fragment key={category}>
                    <TableRow className="bg-muted/50">
                      <TableCell colSpan={permData.roles.length + 1} className="font-semibold text-foreground text-sm py-2">
                        {category}
                      </TableCell>
                    </TableRow>
                    {perms.map(({ perm, label }) => (
                      <TableRow key={perm} data-testid={`row-perm-${perm}`}>
                        <TableCell className="text-sm text-foreground pl-6">{label}</TableCell>
                        {permData.roles.map((role) => {
                          const allowed = role.name === "admin" ? true : (currentMatrix[role.name]?.[perm] ?? false);
                          return (
                            <TableCell key={role.name} className="text-center">
                              <button
                                onClick={() => togglePermission(role.name, perm)}
                                className={`w-7 h-7 rounded-md inline-flex items-center justify-center transition-colors ${role.name === "admin" ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-muted"}`}
                                disabled={role.name === "admin"}
                                data-testid={`toggle-perm-${role.name}-${perm}`}
                              >
                                {allowed ? (
                                  <Check className="w-4 h-4 text-emerald-600" />
                                ) : (
                                  <X className="w-4 h-4 text-red-400" />
                                )}
                              </button>
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {permData.roles.filter(r => r.name !== "admin" && hasChanges[r.name]).map(r => (
              <Button key={r.name} size="sm" onClick={() => saveRole(r.name)} disabled={saveMutation.isPending} data-testid={`button-save-all-${r.name}`}>
                Save {r.displayName} Permissions
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" />
            Role Descriptions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {permData.roles.map((role, i) => (
              <div key={role.id} className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted/30" data-testid={`desc-role-${role.name}`}>
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border flex-shrink-0 ${getRoleColor(role.name, i)}`}>
                  {role.displayName}
                </span>
                <span className="text-sm text-foreground">{role.description || "No description"}</span>
                {role.isSystem && <Badge variant="outline" className="text-[10px] ml-auto flex-shrink-0">System</Badge>}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Dialog open={createRoleOpen} onOpenChange={setCreateRoleOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Role</DialogTitle>
            <DialogDescription>Add a custom role with specific permissions.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Role Name (slug)</Label>
              <Input value={newRoleName} onChange={e => setNewRoleName(e.target.value)} placeholder="e.g. finance_manager" data-testid="input-role-name" />
            </div>
            <div className="space-y-2">
              <Label>Display Name</Label>
              <Input value={newRoleDisplayName} onChange={e => setNewRoleDisplayName(e.target.value)} placeholder="e.g. Finance Manager" data-testid="input-role-display-name" />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea value={newRoleDescription} onChange={e => setNewRoleDescription(e.target.value)} placeholder="What can this role do?" data-testid="input-role-description" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateRoleOpen(false)}>Cancel</Button>
            <Button
              onClick={() => createRoleMutation.mutate({ name: newRoleName, displayName: newRoleDisplayName, description: newRoleDescription })}
              disabled={!newRoleName || !newRoleDisplayName || createRoleMutation.isPending}
              data-testid="button-submit-create-role"
            >
              {createRoleMutation.isPending ? "Creating..." : "Create Role"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AddUserDialog() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AppRole>("viewer");
  const { data: roles } = useQuery<CustomRole[]>({ queryKey: ["/api/admin/roles"] });

  const createUserMutation = useMutation({
    mutationFn: async (data: { username: string; password: string; firstName: string; lastName: string; email: string; role: string }) => {
      const res = await apiRequest("POST", "/api/admin/users", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      toast({ title: "User created", description: "New user has been added successfully." });
      setOpen(false);
      setUsername("");
      setPassword("");
      setFirstName("");
      setLastName("");
      setEmail("");
      setRole("viewer");
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim() || !firstName.trim() || !lastName.trim() || !email.trim()) {
      toast({ title: "Error", description: "All fields are required", variant: "destructive" });
      return;
    }
    if (password.length < 6) {
      toast({ title: "Error", description: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }
    createUserMutation.mutate({ username: username.trim(), password, firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim(), role });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button data-testid="button-add-user" size="sm">
          <UserPlus className="w-4 h-4 mr-2" />
          Add User
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Add New User</DialogTitle>
          <DialogDescription>Create a new user account with login credentials and assign a role.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                data-testid="input-new-user-username"
                placeholder="johndoe"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                data-testid="input-new-user-password"
                placeholder="Min 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="off"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="firstName">First Name</Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="firstName"
                  data-testid="input-new-user-firstname"
                  placeholder="First name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Last Name</Label>
              <Input
                id="lastName"
                data-testid="input-new-user-lastname"
                placeholder="Last name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                data-testid="input-new-user-email"
                placeholder="user@company.ae"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="role">Role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as AppRole)}>
              <SelectTrigger data-testid="select-new-user-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(roles || []).map((r) => (
                  <SelectItem key={r.name} value={r.name}>{r.displayName}</SelectItem>
                ))}
                {(!roles || roles.length === 0) && (
                  <>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="pmo_manager">PMO Manager</SelectItem>
                    <SelectItem value="project_manager">Project Manager</SelectItem>
                    <SelectItem value="viewer">Viewer</SelectItem>
                  </>
                )}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} data-testid="button-cancel-add-user">
              Cancel
            </Button>
            <Button type="submit" disabled={createUserMutation.isPending} data-testid="button-submit-add-user">
              {createUserMutation.isPending ? "Creating..." : "Create User"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditUserDialog({ user, onClose }: { user: UserWithRole; onClose: () => void }) {
  const { toast } = useToast();
  const [firstName, setFirstName] = useState(user.firstName || "");
  const [lastName, setLastName] = useState(user.lastName || "");
  const [email, setEmail] = useState(user.email || "");

  const editMutation = useMutation({
    mutationFn: async (data: { firstName: string; lastName: string; email: string }) => {
      const res = await apiRequest("PUT", `/api/admin/users/${user.id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      toast({ title: "User updated", description: "User details have been saved." });
      onClose();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      toast({ title: "Error", description: "All fields are required", variant: "destructive" });
      return;
    }
    editMutation.mutate({ firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim() });
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Edit User</DialogTitle>
          <DialogDescription>Update user details for {user.firstName} {user.lastName}.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="edit-firstName">First Name</Label>
              <Input id="edit-firstName" data-testid="input-edit-firstname" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-lastName">Last Name</Label>
              <Input id="edit-lastName" data-testid="input-edit-lastname" value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-email">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input id="edit-email" type="email" data-testid="input-edit-email" value={email} onChange={(e) => setEmail(e.target.value)} className="pl-9" />
            </div>
          </div>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel-edit-user">Cancel</Button>
            <Button type="submit" disabled={editMutation.isPending} data-testid="button-save-edit-user">
              {editMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ResetPasswordDialog({ user, onClose }: { user: UserWithRole; onClose: () => void }) {
  const { toast } = useToast();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const resetMutation = useMutation({
    mutationFn: async (data: { newPassword: string }) => {
      const res = await apiRequest("POST", `/api/admin/users/${user.id}/reset-password`, data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Password reset", description: `Password has been reset for ${user.firstName} ${user.lastName}.` });
      onClose();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast({ title: "Error", description: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Error", description: "Passwords do not match", variant: "destructive" });
      return;
    }
    resetMutation.mutate({ newPassword });
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Reset Password</DialogTitle>
          <DialogDescription>Set a new password for {user.firstName} {user.lastName}.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label htmlFor="new-password">New Password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input id="new-password" type="password" data-testid="input-new-password" placeholder="Min 6 characters" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="pl-9" autoComplete="new-password" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-password">Confirm Password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input id="confirm-password" type="password" data-testid="input-confirm-password" placeholder="Repeat password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="pl-9" autoComplete="new-password" />
            </div>
          </div>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel-reset-password">Cancel</Button>
            <Button type="submit" disabled={resetMutation.isPending} data-testid="button-submit-reset-password">
              {resetMutation.isPending ? "Resetting..." : "Reset Password"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function UserManagement() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [editingUser, setEditingUser] = useState<UserWithRole | null>(null);
  const [resetPasswordUser, setResetPasswordUser] = useState<UserWithRole | null>(null);

  const { data: users, isLoading } = useQuery<UserWithRole[]>({
    queryKey: ["/api/admin/users"],
  });

  const { data: allRoles } = useQuery<CustomRole[]>({ queryKey: ["/api/admin/roles"] });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: AppRole }) => {
      await apiRequest("PUT", `/api/admin/users/${userId}/role`, { role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      toast({ title: "Role updated", description: "User role has been updated successfully." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const filtered = users?.filter((user) => {
    const term = searchTerm.toLowerCase();
    if (!term) return true;
    return (
      user.firstName?.toLowerCase().includes(term) ||
      user.lastName?.toLowerCase().includes(term) ||
      user.email?.toLowerCase().includes(term) ||
      user.id.toLowerCase().includes(term)
    );
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap">
        <div>
          <CardTitle className="font-display flex items-center gap-2 text-foreground">
            <Shield className="w-5 h-5 text-primary" />
            User Management
          </CardTitle>
          <CardDescription>{users?.length || 0} registered users</CardDescription>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              data-testid="input-user-search"
              placeholder="Search users..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <AddUserDialog />
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-foreground font-semibold">User</TableHead>
                <TableHead className="text-foreground font-semibold">Username</TableHead>
                <TableHead className="text-foreground font-semibold">Email</TableHead>
                <TableHead className="text-foreground font-semibold">Role</TableHead>
                <TableHead className="text-foreground font-semibold">Joined</TableHead>
                <TableHead className="text-foreground font-semibold">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered?.map((user) => (
                <TableRow key={user.id} data-testid={`row-user-${user.id}`}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={user.profileImageUrl || undefined} />
                        <AvatarFallback className="text-xs font-semibold bg-primary/10 text-primary">
                          {getInitials(user.firstName, user.lastName, user.email)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p data-testid={`text-username-${user.id}`} className="font-medium text-foreground">
                          {user.firstName && user.lastName
                            ? `${user.firstName} ${user.lastName}`
                            : user.firstName || "Unknown User"}
                        </p>
                        <p className="text-xs text-muted-foreground font-mono">{user.id.slice(0, 12)}...</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span data-testid={`text-login-${user.id}`} className="text-sm font-mono text-foreground">
                      {(user as any).username || "—"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span data-testid={`text-email-${user.id}`} className="text-sm text-foreground">
                      {user.email || "N/A"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span
                      data-testid={`badge-role-${user.id}`}
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getRoleColor(user.role)}`}
                    >
                      {getRoleLabel(user.role, allRoles)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm text-foreground">
                      {user.createdAt ? format(new Date(user.createdAt), "MMM dd, yyyy") : "N/A"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Select
                        value={user.role}
                        onValueChange={(value: string) =>
                          updateRoleMutation.mutate({ userId: user.id, role: value as AppRole })
                        }
                        disabled={updateRoleMutation.isPending}
                      >
                        <SelectTrigger data-testid={`select-role-${user.id}`} className="w-[140px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(allRoles || []).map((r) => (
                            <SelectItem key={r.name} value={r.name}>{r.displayName}</SelectItem>
                          ))}
                          {(!allRoles || allRoles.length === 0) && (
                            <>
                              <SelectItem value="admin">Admin</SelectItem>
                              <SelectItem value="pmo_manager">PMO Manager</SelectItem>
                              <SelectItem value="project_manager">Project Manager</SelectItem>
                              <SelectItem value="viewer">Viewer</SelectItem>
                            </>
                          )}
                        </SelectContent>
                      </Select>
                      <Button variant="ghost" size="icon" data-testid={`button-edit-user-${user.id}`} onClick={() => setEditingUser(user)} title="Edit User">
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" data-testid={`button-reset-password-${user.id}`} onClick={() => setResetPasswordUser(user)} title="Reset Password">
                        <KeyRound className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {filtered?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                    <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="font-medium">No users found</p>
                    <p className="text-sm">Try adjusting your search criteria.</p>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
      {editingUser && <EditUserDialog user={editingUser} onClose={() => setEditingUser(null)} />}
      {resetPasswordUser && <ResetPasswordDialog user={resetPasswordUser} onClose={() => setResetPasswordUser(null)} />}
    </Card>
  );
}

function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const escape = (val: string) => {
    if (val.includes(",") || val.includes('"') || val.includes("\n")) {
      return '"' + val.replace(/"/g, '""') + '"';
    }
    return val;
  };
  const csvContent = [headers.map(escape).join(","), ...rows.map(r => r.map(escape).join(","))].join("\n");
  const bom = "\uFEFF";
  const blob = new Blob([bom + csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function ActivityLogs() {
  const [actionFilter, setActionFilter] = useState<string>("all");
  const [entityFilter, setEntityFilter] = useState<string>("all");
  const [userFilter, setUserFilter] = useState("");

  const { data: logs, isLoading } = useQuery<ActivityLog[]>({
    queryKey: ["/api/activity-logs"],
  });

  const uniqueActions = Array.from(new Set(logs?.map((l) => l.action) || []));
  const uniqueEntities = Array.from(new Set(logs?.map((l) => l.entityType) || []));

  const filtered = logs
    ?.filter((log) => {
      if (actionFilter !== "all" && log.action !== actionFilter) return false;
      if (entityFilter !== "all" && log.entityType !== entityFilter) return false;
      if (userFilter) {
        const term = userFilter.toLowerCase();
        const matchesUser =
          log.userName?.toLowerCase().includes(term) || log.userId.toLowerCase().includes(term);
        if (!matchesUser) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime());

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap">
        <div>
          <CardTitle className="font-display flex items-center gap-2 text-foreground">
            <Activity className="w-5 h-5 text-primary" />
            Activity Logs
          </CardTitle>
          <CardDescription>{logs?.length || 0} total events recorded</CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          data-testid="button-export-csv"
          onClick={() => {
            if (!logs || logs.length === 0) return;
            const headers = ["Date", "User", "Action", "Entity Type", "Entity ID", "Details"];
            const rows = logs.map(log => [
              log.createdAt ? format(new Date(log.createdAt), "yyyy-MM-dd HH:mm:ss") : "",
              log.userName || "",
              log.action,
              log.entityType,
              log.entityId != null ? String(log.entityId) : "",
              log.details || "",
            ]);
            downloadCsv(`audit_trail_${format(new Date(), "yyyy-MM-dd")}.csv`, headers, rows);
          }}
          disabled={!logs || logs.length === 0}
        >
          <Download className="w-4 h-4 mr-2" />
          Export CSV
        </Button>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground uppercase tracking-wider">User</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                data-testid="input-log-user-filter"
                placeholder="Filter by user..."
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
                className="pl-9 w-48"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground uppercase tracking-wider">Action</label>
            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger data-testid="select-action-filter" className="w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                {uniqueActions.map((action) => (
                  <SelectItem key={action} value={action}>
                    {action}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground uppercase tracking-wider">Entity Type</label>
            <Select value={entityFilter} onValueChange={setEntityFilter}>
              <SelectTrigger data-testid="select-entity-filter" className="w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Entities</SelectItem>
                {uniqueEntities.map((entity) => (
                  <SelectItem key={entity} value={entity}>
                    {entity}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {(actionFilter !== "all" || entityFilter !== "all" || userFilter) && (
            <Button
              variant="ghost"
              size="sm"
              data-testid="button-clear-filters"
              onClick={() => {
                setActionFilter("all");
                setEntityFilter("all");
                setUserFilter("");
              }}
            >
              <Filter className="w-4 h-4 mr-1" />
              Clear Filters
            </Button>
          )}
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-foreground font-semibold">Timestamp</TableHead>
                <TableHead className="text-foreground font-semibold">User</TableHead>
                <TableHead className="text-foreground font-semibold">Action</TableHead>
                <TableHead className="text-foreground font-semibold">Entity</TableHead>
                <TableHead className="text-foreground font-semibold">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered?.map((log) => (
                <TableRow key={log.id} data-testid={`row-log-${log.id}`}>
                  <TableCell className="whitespace-nowrap text-sm text-foreground">
                    {log.createdAt ? format(new Date(log.createdAt), "MMM dd, yyyy HH:mm") : "N/A"}
                  </TableCell>
                  <TableCell>
                    <span data-testid={`text-log-user-${log.id}`} className="font-medium text-foreground">
                      {log.userName || log.userId}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" data-testid={`badge-action-${log.id}`}>
                      {log.action}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-foreground">{log.entityType}</span>
                      {log.entityId && (
                        <span className="text-xs text-muted-foreground">#{log.entityId}</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm text-foreground max-w-xs truncate block">
                      {log.details || "-"}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
              {filtered?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-12 text-muted-foreground">
                    <Activity className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="font-medium">No activity logs found</p>
                    <p className="text-sm">Try adjusting your filter criteria.</p>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

interface TemplateStageRow {
  name: string;
  sequence: number;
  slaWorkingDays: number;
  ownerRole: string;
}

function CreateTemplateDialog() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [projectType, setProjectType] = useState("");
  const [description, setDescription] = useState("");
  const [stages, setStages] = useState<TemplateStageRow[]>([]);

  const createMutation = useMutation({
    mutationFn: async (data: { name: string; projectType: string; description: string; stagesJson: string }) => {
      const res = await apiRequest("POST", "/api/templates", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      toast({ title: "Template created", description: "Project template has been saved." });
      setOpen(false);
      setName("");
      setProjectType("");
      setDescription("");
      setStages([]);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const addStage = () => {
    setStages((prev) => [
      ...prev,
      { name: "", sequence: prev.length + 1, slaWorkingDays: 5, ownerRole: "" },
    ]);
  };

  const removeStage = (index: number) => {
    setStages((prev) => prev.filter((_, i) => i !== index).map((s, i) => ({ ...s, sequence: i + 1 })));
  };

  const updateStage = (index: number, field: keyof TemplateStageRow, value: string | number) => {
    setStages((prev) => prev.map((s, i) => (i === index ? { ...s, [field]: value } : s)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !projectType) {
      toast({ title: "Error", description: "Name and Project Type are required.", variant: "destructive" });
      return;
    }
    if (stages.length === 0) {
      toast({ title: "Error", description: "Add at least one stage to the template.", variant: "destructive" });
      return;
    }
    const invalidStage = stages.find((s) => !s.name.trim());
    if (invalidStage) {
      toast({ title: "Error", description: "All stages must have a name.", variant: "destructive" });
      return;
    }
    createMutation.mutate({
      name: name.trim(),
      projectType,
      description: description.trim(),
      stagesJson: JSON.stringify(stages),
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button data-testid="button-create-template" size="sm">
          <Plus className="w-4 h-4 mr-2" />
          Create Template
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">Create Project Template</DialogTitle>
          <DialogDescription>Define a reusable template with predefined stages.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label htmlFor="template-name">Template Name</Label>
            <Input
              id="template-name"
              data-testid="input-template-name"
              placeholder="e.g. Standard Fitout Template"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="template-type">Project Type</Label>
            <Select value={projectType} onValueChange={setProjectType}>
              <SelectTrigger data-testid="select-template-type">
                <SelectValue placeholder="Select project type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Fitout">Fitout</SelectItem>
                <SelectItem value="Infrastructure">Infrastructure</SelectItem>
                <SelectItem value="IT Infrastructure">IT Infrastructure</SelectItem>
                <SelectItem value="Branding">Branding</SelectItem>
                <SelectItem value="Mixed">Mixed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="template-description">Description</Label>
            <Textarea
              id="template-description"
              data-testid="input-template-description"
              placeholder="Describe when to use this template..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="resize-none"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Label>Stages</Label>
              <Button type="button" variant="outline" size="sm" onClick={addStage} data-testid="button-add-template-stage">
                <Plus className="w-4 h-4 mr-1" />
                Add Stage
              </Button>
            </div>
            {stages.length === 0 && (
              <p className="text-sm text-muted-foreground py-4 text-center">No stages added yet. Click "Add Stage" to begin.</p>
            )}
            {stages.map((stage, index) => (
              <div key={index} className="flex flex-wrap items-end gap-2 rounded-md border p-3" data-testid={`row-template-stage-${index}`}>
                <div className="space-y-1 flex-1 min-w-[140px]">
                  <Label className="text-xs">Stage Name</Label>
                  <Input
                    data-testid={`input-stage-name-${index}`}
                    placeholder="Stage name"
                    value={stage.name}
                    onChange={(e) => updateStage(index, "name", e.target.value)}
                  />
                </div>
                <div className="space-y-1 w-20">
                  <Label className="text-xs">Seq.</Label>
                  <Input
                    data-testid={`input-stage-sequence-${index}`}
                    type="number"
                    min={1}
                    value={stage.sequence}
                    onChange={(e) => updateStage(index, "sequence", parseInt(e.target.value) || 1)}
                  />
                </div>
                <div className="space-y-1 w-24">
                  <Label className="text-xs">SLA Days</Label>
                  <Input
                    data-testid={`input-stage-sla-${index}`}
                    type="number"
                    min={1}
                    value={stage.slaWorkingDays}
                    onChange={(e) => updateStage(index, "slaWorkingDays", parseInt(e.target.value) || 1)}
                  />
                </div>
                <div className="space-y-1 flex-1 min-w-[120px]">
                  <Label className="text-xs">Owner Role</Label>
                  <Input
                    data-testid={`input-stage-owner-role-${index}`}
                    placeholder="e.g. Contractor"
                    value={stage.ownerRole}
                    onChange={(e) => updateStage(index, "ownerRole", e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeStage(index)}
                  data-testid={`button-remove-stage-${index}`}
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            ))}
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} data-testid="button-cancel-template">
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending} data-testid="button-submit-template">
              {createMutation.isPending ? "Creating..." : "Create Template"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TemplateManagement() {
  const { toast } = useToast();
  const { data: templates, isLoading } = useQuery<ProjectTemplate[]>({
    queryKey: ["/api/templates"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      toast({ title: "Template deleted", description: "Project template has been removed." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const getStageCount = (stagesJson: string): number => {
    try {
      const parsed = JSON.parse(stagesJson);
      return Array.isArray(parsed) ? parsed.length : 0;
    } catch {
      return 0;
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap">
        <div>
          <CardTitle className="font-display flex items-center gap-2 text-foreground">
            <FileText className="w-5 h-5 text-primary" />
            Project Templates
          </CardTitle>
          <CardDescription>{templates?.length || 0} templates available</CardDescription>
        </div>
        <CreateTemplateDialog />
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-foreground font-semibold">Name</TableHead>
                <TableHead className="text-foreground font-semibold">Project Type</TableHead>
                <TableHead className="text-foreground font-semibold">Stages</TableHead>
                <TableHead className="text-foreground font-semibold">Created</TableHead>
                <TableHead className="text-foreground font-semibold">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {templates?.map((template) => (
                <TableRow key={template.id} data-testid={`row-template-${template.id}`}>
                  <TableCell>
                    <span data-testid={`text-template-name-${template.id}`} className="font-medium text-foreground">
                      {template.name}
                    </span>
                    {template.description && (
                      <p className="text-xs text-muted-foreground mt-0.5 max-w-xs truncate">{template.description}</p>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" data-testid={`badge-template-type-${template.id}`}>
                      {template.projectType}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span data-testid={`text-template-stages-${template.id}`} className="text-sm text-foreground">
                      {getStageCount(template.stagesJson)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm text-foreground">
                      {template.createdAt ? format(new Date(template.createdAt), "MMM dd, yyyy") : "N/A"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteMutation.mutate(template.id)}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-template-${template.id}`}
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {(!templates || templates.length === 0) && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-12 text-muted-foreground">
                    <FileText className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="font-medium">No templates yet</p>
                    <p className="text-sm">Create a template to get started.</p>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

function DataManagement() {
  const { toast } = useToast();
  const [confirmText, setConfirmText] = useState("");
  const [selectedScope, setSelectedScope] = useState<string | null>(null);

  const resetMutation = useMutation({
    mutationFn: async (scope: string) => {
      const res = await apiRequest("DELETE", "/api/admin/reset-data", { scope });
      return res.json();
    },
    onSuccess: (data: any) => {
      toast({ title: "Data Reset Complete", description: data.message });
      setConfirmText("");
      setSelectedScope(null);
      queryClient.invalidateQueries();
    },
    onError: (err: Error) => {
      toast({ title: "Reset Failed", description: err.message, variant: "destructive" });
    },
  });

  const scopes = [
    {
      id: "all",
      title: "Reset All Data",
      description: "Removes all projects, stakeholders, stages, alerts, penalties, risks, financial impacts, comments, activity logs, notifications, and templates. Only user accounts and roles are preserved.",
      confirmWord: "RESET ALL",
    },
    {
      id: "projects",
      title: "Reset Projects Only",
      description: "Removes all projects and their related data (stages, sub-tasks, alerts, penalties, risks, financial impacts, comments). Stakeholders, templates, user accounts, and roles are preserved.",
      confirmWord: "RESET PROJECTS",
    },
    {
      id: "logs",
      title: "Clear Logs & Notifications",
      description: "Removes all activity logs and notifications. Everything else is preserved.",
      confirmWord: "CLEAR LOGS",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Database className="w-5 h-5" />
          Data Management
        </CardTitle>
        <CardDescription>
          Reset application data for UAT testing or production preparation. User accounts and roles are always preserved.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-amber-800 dark:text-amber-200 text-sm">Warning: These actions cannot be undone</p>
            <p className="text-amber-700 dark:text-amber-300 text-sm mt-1">
              Data deletion is permanent. Make sure you have exported any data you need before proceeding.
            </p>
          </div>
        </div>

        <div className="grid gap-4">
          {scopes.map((scope) => (
            <div key={scope.id} className="border rounded-xl p-5 space-y-4" data-testid={`card-reset-${scope.id}`}>
              <div>
                <h3 className="font-semibold text-foreground">{scope.title}</h3>
                <p className="text-sm text-muted-foreground mt-1">{scope.description}</p>
              </div>

              {selectedScope === scope.id ? (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-destructive">
                    Type <span className="font-mono bg-destructive/10 px-1.5 py-0.5 rounded">{scope.confirmWord}</span> to confirm:
                  </p>
                  <div className="flex gap-2">
                    <Input
                      value={confirmText}
                      onChange={(e) => setConfirmText(e.target.value)}
                      placeholder={scope.confirmWord}
                      className="max-w-xs font-mono"
                      data-testid={`input-confirm-${scope.id}`}
                    />
                    <Button
                      variant="destructive"
                      disabled={confirmText !== scope.confirmWord || resetMutation.isPending}
                      onClick={() => resetMutation.mutate(scope.id)}
                      data-testid={`button-confirm-${scope.id}`}
                    >
                      {resetMutation.isPending ? "Resetting..." : "Confirm Delete"}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => { setSelectedScope(null); setConfirmText(""); }}
                      data-testid={`button-cancel-${scope.id}`}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant={scope.id === "logs" ? "outline" : "destructive"}
                  onClick={() => { setSelectedScope(scope.id); setConfirmText(""); }}
                  data-testid={`button-reset-${scope.id}`}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  {scope.title}
                </Button>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function SystemSettings() {
  const { toast } = useToast();

  const { data: settings, isLoading } = useQuery<Record<string, string>>({
    queryKey: ["/api/settings"],
  });

  const updateSetting = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      apiRequest("PUT", `/api/settings/${key}`, { value }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({ title: "Setting updated", description: "The setting has been saved." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update setting.", variant: "destructive" });
    },
  });

  const emailEnabled = settings?.email_notifications_enabled !== "false";

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="w-5 h-5" />
            Email Notifications
          </CardTitle>
          <CardDescription>
            Control email notifications sent by the system. When disabled, no emails will be sent for SLA alerts, task assignments, or status changes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between p-4 rounded-lg border bg-card" data-testid="setting-email-notifications">
            <div className="flex items-center gap-3">
              {emailEnabled ? (
                <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center">
                  <Bell className="w-5 h-5 text-emerald-600" />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                  <BellOff className="w-5 h-5 text-red-600" />
                </div>
              )}
              <div>
                <p className="font-medium text-foreground">Email Notifications</p>
                <p className="text-sm text-muted-foreground">
                  {emailEnabled ? "Emails are currently being sent for all system events" : "All email notifications are currently paused"}
                </p>
              </div>
            </div>
            <Switch
              checked={emailEnabled}
              onCheckedChange={(checked) => {
                updateSetting.mutate({
                  key: "email_notifications_enabled",
                  value: checked ? "true" : "false",
                });
              }}
              disabled={updateSetting.isPending}
              data-testid="switch-email-notifications"
            />
          </div>

          <div className="rounded-lg border bg-muted/30 p-4">
            <h4 className="text-sm font-semibold mb-3 text-foreground">Email Types Controlled</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { icon: "🚨", label: "SLA Breach Alerts", desc: "Critical SLA violation notifications" },
                { icon: "⚠️", label: "SLA Warning Alerts", desc: "Early warning for at-risk stages" },
                { icon: "📋", label: "Task Assignment", desc: "Notifications when tasks are assigned" },
                { icon: "🔄", label: "Status Changes", desc: "Project status and RAG changes" },
                { icon: "📢", label: "Escalation Emails", desc: "Stakeholder escalation notifications" },
                { icon: "🔗", label: "External Task Links", desc: "Secure links for external assignees" },
              ].map((item) => (
                <div key={item.label} className="flex items-start gap-2 text-sm">
                  <span className="text-base mt-0.5">{item.icon}</span>
                  <div>
                    <p className="font-medium text-foreground">{item.label}</p>
                    <p className="text-xs text-muted-foreground">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Check className="w-5 h-5" />
            Email Approval Actions
          </CardTitle>
          <CardDescription>
            When email notifications are enabled, action buttons are included in notification emails allowing recipients to take action directly from email.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border bg-muted/30 p-4">
            <h4 className="text-sm font-semibold mb-3 text-foreground">Available Email Actions</h4>
            <div className="space-y-3">
              {[
                { action: "Acknowledge Alert", desc: "Recipients can acknowledge SLA alerts directly from the email", color: "bg-emerald-100 text-emerald-700" },
                { action: "Resolve Alert", desc: "Mark SLA alerts as resolved with a single click in the email", color: "bg-blue-100 text-blue-700" },
                { action: "Start Task", desc: "Mark assigned tasks as In Progress from the notification email", color: "bg-violet-100 text-violet-700" },
                { action: "Complete Task", desc: "Mark tasks as Completed directly from the email notification", color: "bg-emerald-100 text-emerald-700" },
              ].map((item) => (
                <div key={item.action} className="flex items-center gap-3 p-3 rounded-md border bg-background">
                  <Badge className={`${item.color} border-0 text-xs`} data-testid={`badge-action-${item.action.toLowerCase().replace(/\s/g, '-')}`}>
                    {item.action}
                  </Badge>
                  <p className="text-sm text-muted-foreground">{item.desc}</p>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-4">
              Action links expire after 7 days and can only be used once. Each action is logged in the system activity trail.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
