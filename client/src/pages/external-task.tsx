import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle2, Clock, AlertTriangle, Calendar, Briefcase, Layers, User, Mail } from "lucide-react";
import { format } from "date-fns";

interface ExternalTask {
  id: number;
  name: string;
  description: string | null;
  status: string;
  assignee: string | null;
  assigneeEmail: string | null;
  plannedStartDate: string | null;
  plannedEndDate: string | null;
  actualStartDate: string | null;
  actualEndDate: string | null;
  percentComplete: number | null;
  slaStatus: string | null;
  projectName: string;
  stageName: string;
  projectId: number;
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    "Pending": "bg-slate-100 text-slate-600 border-slate-200",
    "In Progress": "bg-blue-50 text-blue-600 border-blue-200",
    "Completed": "bg-emerald-50 text-emerald-600 border-emerald-200",
    "Blocked": "bg-red-50 text-red-600 border-red-200",
    "In Review": "bg-amber-50 text-amber-600 border-amber-200",
    "On Hold": "bg-orange-50 text-orange-600 border-orange-200",
  };
  return <Badge className={`${colors[status] || "bg-gray-100 text-gray-600"} border font-medium`}>{status}</Badge>;
}

export default function ExternalTask() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const [task, setTask] = useState<ExternalTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch(`/api/external/task/${token}`)
      .then(res => {
        if (!res.ok) throw new Error("Task not found");
        return res.json();
      })
      .then(data => {
        setTask(data);
        setNewStatus(data.status);
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  }, [token]);

  const handleUpdate = async () => {
    if (!newStatus || newStatus === task?.status) return;
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch(`/api/external/task/${token}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error("Failed to update");
      const updated = await res.json();
      setTask(prev => prev ? { ...prev, status: updated.status, actualStartDate: updated.actualStartDate, actualEndDate: updated.actualEndDate } : prev);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("Failed to update task. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-violet-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-lg">
          <CardHeader><Skeleton className="h-6 w-48" /><Skeleton className="h-4 w-32 mt-2" /></CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !task) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-violet-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-lg text-center">
          <CardContent className="py-12">
            <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Task Not Found</h2>
            <p className="text-sm text-gray-500">This link may have expired or the task has been removed. Please contact the project manager for a new link.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isCompleted = task.status === "Completed";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-violet-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg space-y-4">
        <div className="text-center mb-6">
          <h1 className="text-xl font-bold text-gray-900">Al Naboodah Projects</h1>
          <p className="text-xs text-gray-500">Task Update Portal</p>
        </div>

        <Card className="border border-gray-200 shadow-sm" data-testid="external-task-card">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <CardTitle className="text-lg font-semibold text-gray-900" data-testid="text-task-name">{task.name}</CardTitle>
                {task.description && <CardDescription className="mt-1 text-sm">{task.description}</CardDescription>}
              </div>
              <StatusBadge status={task.status} />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Briefcase className="w-4 h-4 text-violet-500" />
                <div>
                  <p className="text-xs text-gray-400">Project</p>
                  <p className="font-medium text-gray-900" data-testid="text-project-name">{task.projectName}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Layers className="w-4 h-4 text-blue-500" />
                <div>
                  <p className="text-xs text-gray-400">Stage</p>
                  <p className="font-medium text-gray-900" data-testid="text-stage-name">{task.stageName}</p>
                </div>
              </div>
              {task.assignee && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <User className="w-4 h-4 text-emerald-500" />
                  <div>
                    <p className="text-xs text-gray-400">Assigned To</p>
                    <p className="font-medium text-gray-900">{task.assignee}</p>
                  </div>
                </div>
              )}
              {task.slaStatus && task.slaStatus !== "N/A" && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Clock className="w-4 h-4 text-amber-500" />
                  <div>
                    <p className="text-xs text-gray-400">SLA Status</p>
                    <p className="font-medium text-gray-900">{task.slaStatus}</p>
                  </div>
                </div>
              )}
            </div>

            {(task.plannedStartDate || task.plannedEndDate) && (
              <div className="bg-gray-50 rounded-lg p-3 border border-gray-100">
                <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-2">
                  <Calendar className="w-3.5 h-3.5" />
                  <span className="font-medium">Schedule</span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  {task.plannedStartDate && (
                    <div>
                      <p className="text-xs text-gray-400">Planned Start</p>
                      <p className="font-medium">{format(new Date(task.plannedStartDate), "dd MMM yyyy")}</p>
                    </div>
                  )}
                  {task.plannedEndDate && (
                    <div>
                      <p className="text-xs text-gray-400">Planned End</p>
                      <p className="font-medium">{format(new Date(task.plannedEndDate), "dd MMM yyyy")}</p>
                    </div>
                  )}
                  {task.actualStartDate && (
                    <div>
                      <p className="text-xs text-gray-400">Actual Start</p>
                      <p className="font-medium text-emerald-600">{format(new Date(task.actualStartDate), "dd MMM yyyy")}</p>
                    </div>
                  )}
                  {task.actualEndDate && (
                    <div>
                      <p className="text-xs text-gray-400">Actual End</p>
                      <p className="font-medium text-emerald-600">{format(new Date(task.actualEndDate), "dd MMM yyyy")}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {!isCompleted && (
              <div className="border-t pt-4 space-y-3">
                <h3 className="text-sm font-semibold text-gray-900">Update Task Status</h3>
                <Select value={newStatus} onValueChange={setNewStatus}>
                  <SelectTrigger className="w-full" data-testid="select-external-status">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Pending">Pending</SelectItem>
                    <SelectItem value="In Progress">In Progress</SelectItem>
                    <SelectItem value="Blocked">Blocked</SelectItem>
                    <SelectItem value="In Review">In Review</SelectItem>
                    <SelectItem value="Completed">Completed</SelectItem>
                    <SelectItem value="On Hold">On Hold</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  onClick={handleUpdate}
                  disabled={saving || newStatus === task.status}
                  className="w-full bg-violet-600 hover:bg-violet-700"
                  data-testid="button-update-external-task"
                >
                  {saving ? "Updating..." : "Update Status"}
                </Button>
              </div>
            )}

            {isCompleted && (
              <div className="border-t pt-4">
                <div className="flex items-center gap-2 justify-center text-emerald-600 bg-emerald-50 rounded-lg p-3">
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="text-sm font-medium">This task has been completed</span>
                </div>
              </div>
            )}

            {saved && (
              <div className="flex items-center gap-2 justify-center text-emerald-600 bg-emerald-50 rounded-lg p-2 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4" />
                <span className="text-sm font-medium">Status updated successfully</span>
              </div>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-gray-400">Al Naboodah Group · Project Management Office</p>
      </div>
    </div>
  );
}
