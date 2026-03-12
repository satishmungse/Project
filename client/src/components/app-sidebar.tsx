import { Briefcase, FolderKanban, LayoutDashboard, Users, Users2, AlertTriangle, ShieldCheck, BarChart3, LogOut, Bell, CheckCheck, Sparkles, Home, GanttChart, TrendingUp } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import alNaboodahLogo from "@assets/Al_Naboodah_logo_(1)_1772034534270.png";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDistanceToNow } from "date-fns";
import type { Notification } from "@shared/schema";

const NAV_ICON_COLORS: Record<string, string> = {
  "My Work": "text-violet-400",
  "Dashboard": "text-sky-400",
  "Projects": "text-emerald-400",
  "Stakeholders": "text-amber-400",
  "Resources": "text-indigo-400",
  "Alerts": "text-rose-400",
  "Reports": "text-teal-400",
  "Timeline": "text-cyan-400",
  "Forecasting": "text-indigo-400",
  "AI Insights": "text-fuchsia-400",
  "Admin Panel": "text-orange-400",
};

const mainNav = [
  { title: "My Work", url: "/my-work", icon: Briefcase },
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Projects", url: "/projects", icon: FolderKanban },
  { title: "Stakeholders", url: "/stakeholders", icon: Users },
  { title: "Resources", url: "/resources", icon: Users2 },
  { title: "Alerts", url: "/alerts", icon: AlertTriangle },
  { title: "Reports", url: "/reports", icon: BarChart3 },
  { title: "Timeline", url: "/timeline", icon: GanttChart },
  { title: "Forecasting", url: "/forecasting", icon: TrendingUp },
  { title: "AI Insights", url: "/ai-insights", icon: Sparkles },
];

function NotificationBell() {
  const [, setLocation] = useLocation();
  const { data: notifications = [] } = useQuery<Notification[]>({
    queryKey: ["/api/notifications"],
    refetchInterval: 30000,
  });

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const markReadMutation = useMutation({
    mutationFn: (id: number) => apiRequest("PATCH", `/api/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/notifications"] }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => apiRequest("PATCH", "/api/notifications/read-all"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/notifications"] }),
  });

  const typeIcons: Record<string, string> = {
    "Task Assignment": "📋",
    "SLA Breach": "🔴",
    "SLA Warning": "🟠",
    "At Risk": "🟡",
    "Status Change": "🔄",
    "RAG Alert": "⚠️",
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className="relative p-2 rounded-lg text-sidebar-foreground/50 hover:text-white hover:bg-white/5 transition-all duration-150"
          data-testid="button-notifications"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 h-5 min-w-5 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center animate-in zoom-in duration-200" data-testid="badge-notification-count">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0 rounded-xl shadow-xl border-white/10 bg-card" side="right" align="start" sideOffset={8}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
          <h4 className="text-sm font-semibold text-foreground">Notifications</h4>
          {unreadCount > 0 && (
            <button
              onClick={() => markAllReadMutation.mutate()}
              className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 font-medium"
              data-testid="button-mark-all-read"
            >
              <CheckCheck className="h-3 w-3" />
              Mark all read
            </button>
          )}
        </div>
        <ScrollArea className="max-h-80">
          {notifications.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              No notifications
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {notifications.slice(0, 20).map((notif) => (
                <button
                  key={notif.id}
                  className={`w-full text-left px-4 py-3 hover:bg-white/5 transition-colors ${!notif.isRead ? "bg-primary/5" : ""}`}
                  data-testid={`notification-item-${notif.id}`}
                  onClick={() => {
                    if (!notif.isRead) markReadMutation.mutate(notif.id);
                    if (notif.link) setLocation(notif.link);
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    <span className="text-base mt-0.5 flex-shrink-0">{typeIcons[notif.type] || "📌"}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold truncate text-foreground">{notif.title}</p>
                        {!notif.isRead && (
                          <span className="h-2 w-2 rounded-full bg-primary flex-shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{notif.message}</p>
                      <p className="text-[10px] text-muted-foreground/60 mt-1">
                        {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </ScrollArea>
        {notifications.length > 0 && (
          <div className="border-t border-white/5 px-4 py-2.5 text-center">
            <button
              onClick={() => setLocation("/alerts")}
              className="text-xs text-primary hover:text-primary/80 font-medium"
              data-testid="link-view-all-notifications"
            >
              View all alerts
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

export function AppSidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();

  const { data: roleData } = useQuery<{ role: string }>({
    queryKey: ["/api/me/role"],
    enabled: !!user,
    retry: false,
  });

  const isAdmin = roleData?.role === "admin";
  const isPMO = roleData?.role === "pmo_manager" || isAdmin;

  const userInitials = user
    ? ((user.firstName?.[0] || "") + (user.lastName?.[0] || "")).toUpperCase() || "U"
    : "U";

  const roleLabel: Record<string, string> = {
    admin: "Administrator",
    pmo_manager: "PMO Manager",
    project_manager: "Project Manager",
    viewer: "Viewer",
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-4 pb-3">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 px-1 flex-1 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0 overflow-hidden border border-white/5">
              <img src={alNaboodahLogo} alt="Al Naboodah" className="h-7 w-7 object-contain" />
            </div>
            <div className="flex flex-col overflow-hidden group-data-[collapsible=icon]:hidden">
              <span className="truncate font-bold text-sm tracking-tight text-white leading-tight">Al Naboodah</span>
              <span className="truncate text-[10px] font-medium text-sidebar-foreground/40">Projects</span>
            </div>
          </Link>
          <div className="group-data-[collapsible=icon]:hidden">
            <NotificationBell />
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent className="px-3 pt-1">
        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] uppercase tracking-[0.15em] font-semibold px-3 mb-0.5 text-sidebar-foreground/25">
            Main
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNav.map((item) => {
                const isActive = location === item.url || (item.url !== "/" && location.startsWith(item.url));
                const iconColor = NAV_ICON_COLORS[item.title] || "text-sidebar-foreground/50";
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={item.title}
                      size="default"
                      className={isActive
                        ? "bg-violet-500/15 text-white font-medium border-l-2 border-violet-400"
                        : "text-sidebar-foreground/60 hover:text-white hover:bg-white/5"
                      }
                    >
                      <Link href={item.url} data-testid={`nav-${item.title.toLowerCase().replace(/\s/g, '-')}`}>
                        <item.icon className={isActive ? "text-violet-400" : iconColor} />
                        <span className="text-[13px]">{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {(isAdmin || isPMO) && (
          <>
            <SidebarSeparator className="mx-3 my-2 opacity-10" />
            <SidebarGroup>
              <SidebarGroupLabel className="text-[10px] uppercase tracking-[0.15em] font-semibold px-3 mb-0.5 text-sidebar-foreground/25">
                Admin
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={location === "/admin"}
                      tooltip="Admin Panel"
                      size="default"
                      className={location === "/admin"
                        ? "bg-violet-500/15 text-white font-medium border-l-2 border-violet-400"
                        : "text-sidebar-foreground/60 hover:text-white hover:bg-white/5"
                      }
                    >
                      <Link href="/admin" data-testid="nav-admin-panel">
                        <ShieldCheck className={location === "/admin" ? "text-violet-400" : NAV_ICON_COLORS["Admin Panel"]} />
                        <span className="text-[13px]">Admin Panel</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}
      </SidebarContent>

      <SidebarFooter className="p-3 mt-auto">
        <div className="h-px bg-white/5 mx-2 mb-3" />
        {user && (
          <div className="flex items-center gap-3 px-2 group-data-[collapsible=icon]:justify-center">
            <Avatar className="h-8 w-8 flex-shrink-0">
              <AvatarFallback className="bg-violet-500/20 text-violet-300 text-xs font-bold">
                {userInitials}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="text-[13px] font-medium text-white/80 truncate leading-tight">
                {user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : user.firstName || "User"}
              </p>
              <p className="text-[11px] text-sidebar-foreground/35 truncate">
                {roleLabel[roleData?.role || ""] || "User"}
              </p>
            </div>
            <button
              onClick={() => logout()}
              className="p-1.5 rounded-md text-sidebar-foreground/25 hover:text-rose-400 hover:bg-white/5 transition-colors group-data-[collapsible=icon]:hidden"
              data-testid="button-logout"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
