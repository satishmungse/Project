import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge, RagBadge } from "@/components/ui-badges";
import { Link } from "wouter";
import { format, isThisWeek, isPast, differenceInBusinessDays } from "date-fns";
import { ClipboardList, AlertTriangle, Bell, CheckCircle2, Clock, ListChecks, ChevronRight } from "lucide-react";
import type { ProjectWithDetails, SubTask, Stage, Notification } from "@shared/schema";

function calculateSlaConsumed(stage: Stage): number {
  if (!stage.actualStartDate || !stage.slaWorkingDays || stage.slaWorkingDays <= 0) return 0;
  const start = new Date(stage.actualStartDate);
  const now = stage.actualEndDate ? new Date(stage.actualEndDate) : new Date();
  const elapsed = differenceInBusinessDays(now, start);
  return Math.round((elapsed / stage.slaWorkingDays) * 100);
}

interface TaskWithContext extends SubTask {
  projectName: string;
  projectDisplayId: string;
  projectDbId: number;
  stageName: string;
}

export default function MyWork() {
  const { user } = useAuth();

  const { data: projects, isLoading: projectsLoading } = useQuery<ProjectWithDetails[]>({
    queryKey: ["/api/projects"],
  });

  const { data: notificationsData, isLoading: notificationsLoading } = useQuery<Notification[]>({
    queryKey: ["/api/notifications"],
    enabled: !!user,
  });

  if (projectsLoading) {
    return (
      <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28 rounded-md" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-80 rounded-md" />
          <Skeleton className="h-80 rounded-md" />
        </div>
      </div>
    );
  }

  const userName = user ? [user.firstName, user.lastName].filter(Boolean).join(" ") : "";

  const allTasks: TaskWithContext[] = [];
  const allStagesAtRisk: (Stage & { projectName: string; projectDbId: number; slaConsumed: number })[] = [];

  (projects || []).forEach((project) => {
    (project.stages || []).forEach((stage) => {
      (stage.subTasks || []).forEach((task) => {
        if (task.assignee && userName && task.assignee.toLowerCase() === userName.toLowerCase()) {
          allTasks.push({
            ...task,
            projectName: project.name,
            projectDisplayId: project.projectId,
            projectDbId: project.id,
            stageName: stage.name,
          });
        }
      });

      const slaConsumed = calculateSlaConsumed(stage);
      if (slaConsumed > 70 && stage.status !== "Completed") {
        allStagesAtRisk.push({
          ...stage,
          projectName: project.name,
          projectDbId: project.id,
          slaConsumed,
        });
      }
    });
  });

  const tasksByStatus: Record<string, TaskWithContext[]> = {};
  allTasks.forEach((task) => {
    const status = task.status || "Pending";
    if (!tasksByStatus[status]) tasksByStatus[status] = [];
    tasksByStatus[status].push(task);
  });

  const statusOrder = ["In Progress", "Pending", "Blocked", "In Review", "Completed"];
  const orderedStatuses = statusOrder.filter((s) => tasksByStatus[s]);
  Object.keys(tasksByStatus).forEach((s) => {
    if (!orderedStatuses.includes(s)) orderedStatuses.push(s);
  });

  const tasksDueThisWeek = allTasks.filter((t) => t.plannedEndDate && isThisWeek(new Date(t.plannedEndDate)));
  const overdueItems = allTasks.filter(
    (t) => t.plannedEndDate && isPast(new Date(t.plannedEndDate)) && t.status !== "Completed"
  );

  const notifications = (notificationsData || []).slice(0, 10);

  allStagesAtRisk.sort((a, b) => b.slaConsumed - a.slaConsumed);

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground tracking-tight" data-testid="text-my-work-title">
          My Work
        </h1>
        <p className="text-muted-foreground">
          {userName ? `Welcome back, ${userName}` : "Your tasks, alerts, and items requiring attention."}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card data-testid="card-total-tasks">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Assigned Tasks</CardTitle>
            <ListChecks className="w-5 h-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-tasks">{allTasks.length}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {allTasks.filter((t) => t.status !== "Completed").length} active
            </p>
          </CardContent>
        </Card>

        <Card data-testid="card-due-this-week">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Due This Week</CardTitle>
            <Clock className="w-5 h-5 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-due-this-week">{tasksDueThisWeek.length}</div>
            <p className="text-xs text-muted-foreground mt-1">tasks ending this week</p>
          </CardContent>
        </Card>

        <Card data-testid="card-overdue">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Overdue</CardTitle>
            <AlertTriangle className="w-5 h-5 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600 dark:text-red-400" data-testid="text-overdue">{overdueItems.length}</div>
            <p className="text-xs text-muted-foreground mt-1">past due date</p>
          </CardContent>
        </Card>

        <Card data-testid="card-stages-at-risk">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Stages at Risk</CardTitle>
            <AlertTriangle className="w-5 h-5 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400" data-testid="text-stages-risk-count">{allStagesAtRisk.length}</div>
            <p className="text-xs text-muted-foreground mt-1">SLA &gt; 70% consumed</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="lg:col-span-2" data-testid="card-my-tasks">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5" />
              My Tasks
            </CardTitle>
            <Badge variant="secondary" className="no-default-active-elevate">{allTasks.length}</Badge>
          </CardHeader>
          <CardContent>
            {allTasks.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <ClipboardList className="w-10 h-10 mx-auto mb-3 opacity-40" />
                <p>No tasks assigned to you yet.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {orderedStatuses.map((status) => (
                  <div key={status}>
                    <div className="flex items-center gap-2 mb-3">
                      <StatusBadge status={status} />
                      <span className="text-xs text-muted-foreground">({tasksByStatus[status].length})</span>
                    </div>
                    <div className="space-y-2">
                      {tasksByStatus[status].map((task) => (
                        <Link key={task.id} href={`/projects/${task.projectDbId}`}>
                          <div
                            className="flex items-center justify-between gap-4 p-3 rounded-md border border-border/50 hover-elevate cursor-pointer"
                            data-testid={`task-row-${task.id}`}
                          >
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate" data-testid={`text-task-name-${task.id}`}>{task.name}</p>
                              <p className="text-xs text-muted-foreground truncate mt-0.5">
                                {task.projectName} &middot; {task.stageName}
                              </p>
                            </div>
                            <div className="flex items-center gap-3 flex-shrink-0 flex-wrap">
                              {task.percentComplete != null && task.percentComplete > 0 && (
                                <span className="text-xs text-muted-foreground">{task.percentComplete}%</span>
                              )}
                              {task.plannedEndDate && (
                                <span className={`text-xs ${isPast(new Date(task.plannedEndDate)) && task.status !== "Completed" ? "text-red-500 font-medium" : "text-muted-foreground"}`}>
                                  {format(new Date(task.plannedEndDate), "MMM d")}
                                </span>
                              )}
                              <ChevronRight className="w-4 h-4 text-muted-foreground" />
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card data-testid="card-stages-at-risk-list">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              Stages at Risk
            </CardTitle>
            <Badge variant="secondary" className="no-default-active-elevate">{allStagesAtRisk.length}</Badge>
          </CardHeader>
          <CardContent>
            {allStagesAtRisk.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <CheckCircle2 className="w-10 h-10 mx-auto mb-3 opacity-40" />
                <p>No stages at risk. All SLAs on track.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {allStagesAtRisk.slice(0, 15).map((stage) => (
                  <Link key={stage.id} href={`/projects/${stage.projectDbId}`}>
                    <div
                      className="flex items-center justify-between gap-4 p-3 rounded-md border border-border/50 hover-elevate cursor-pointer"
                      data-testid={`stage-risk-row-${stage.id}`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate" data-testid={`text-stage-name-${stage.id}`}>{stage.name}</p>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">{stage.projectName}</p>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        <Badge
                          variant={stage.slaConsumed >= 100 ? "destructive" : "secondary"}
                          className="no-default-active-elevate"
                          data-testid={`text-sla-consumed-${stage.id}`}
                        >
                          {stage.slaConsumed}% SLA
                        </Badge>
                        <ChevronRight className="w-4 h-4 text-muted-foreground" />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-recent-notifications">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle className="flex items-center gap-2">
              <Bell className="w-5 h-5" />
              Recent Notifications
            </CardTitle>
            {notifications.length > 0 && (
              <Badge variant="secondary" className="no-default-active-elevate">
                {notifications.filter((n) => !n.isRead).length} unread
              </Badge>
            )}
          </CardHeader>
          <CardContent>
            {notificationsLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 rounded-md" />)}
              </div>
            ) : notifications.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Bell className="w-10 h-10 mx-auto mb-3 opacity-40" />
                <p>No notifications yet.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {notifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={`p-3 rounded-md border border-border/50 ${!notification.isRead ? "bg-primary/5" : ""}`}
                    data-testid={`notification-row-${notification.id}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${!notification.isRead ? "bg-primary" : "bg-muted-foreground/30"}`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate" data-testid={`text-notification-title-${notification.id}`}>{notification.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{notification.message}</p>
                        {notification.createdAt && (
                          <p className="text-xs text-muted-foreground/70 mt-1">
                            {format(new Date(notification.createdAt), "MMM d, h:mm a")}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
