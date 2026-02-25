import { Briefcase, FolderKanban, LayoutDashboard, Users, AlertTriangle, ShieldCheck, BarChart3, LogOut, ChevronRight } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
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

const mainNav = [
  { title: "My Work", url: "/my-work", icon: Briefcase },
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Projects", url: "/projects", icon: FolderKanban },
  { title: "Stakeholders", url: "/stakeholders", icon: Users },
  { title: "Alerts", url: "/alerts", icon: AlertTriangle },
  { title: "Reports", url: "/reports", icon: BarChart3 },
];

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
      <SidebarHeader className="p-5 pb-4">
        <Link href="/" className="flex items-center gap-3 px-1">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-600 to-blue-700 flex items-center justify-center flex-shrink-0 overflow-hidden shadow-md shadow-blue-600/20">
            <img src={alNaboodahLogo} alt="Al Naboodah" className="h-8 w-8 object-contain" />
          </div>
          <div className="flex flex-col overflow-hidden group-data-[collapsible=icon]:hidden">
            <span className="truncate font-bold text-base tracking-tight text-sidebar-foreground leading-tight">InfraTrack</span>
            <span className="truncate text-[11px] font-medium tracking-wide text-sidebar-foreground/50">PMO Management</span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarSeparator className="mx-5 opacity-60" />

      <SidebarContent className="px-3 pt-3">
        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] uppercase tracking-[0.12em] font-semibold px-3 mb-1 text-sidebar-foreground/40">
            Navigation
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNav.map((item) => {
                const isActive = location === item.url || (item.url !== "/" && location.startsWith(item.url));
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={item.title}
                      size="default"
                      className={isActive
                        ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold shadow-sm"
                        : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-muted"
                      }
                    >
                      <Link href={item.url} data-testid={`nav-${item.title.toLowerCase().replace(/\s/g, '-')}`}>
                        <item.icon className={isActive ? "text-sidebar-primary" : ""} />
                        <span>{item.title}</span>
                        {isActive && <ChevronRight className="ml-auto h-3.5 w-3.5 opacity-50" />}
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
            <SidebarSeparator className="mx-3 my-2 opacity-60" />
            <SidebarGroup>
              <SidebarGroupLabel className="text-[10px] uppercase tracking-[0.12em] font-semibold px-3 mb-1 text-sidebar-foreground/40">
                Administration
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
                        ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold shadow-sm"
                        : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-muted"
                      }
                    >
                      <Link href="/admin" data-testid="nav-admin-panel">
                        <ShieldCheck className={location === "/admin" ? "text-sidebar-primary" : ""} />
                        <span>Admin Panel</span>
                        {location === "/admin" && <ChevronRight className="ml-auto h-3.5 w-3.5 opacity-50" />}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}
      </SidebarContent>

      <SidebarFooter className="p-4 mt-auto">
        <SidebarSeparator className="mx-1 mb-3 opacity-60" />
        {user && (
          <div className="flex items-center gap-3 px-2 group-data-[collapsible=icon]:justify-center">
            <Avatar className="h-9 w-9 flex-shrink-0 border-2 border-sidebar-primary/20">
              <AvatarFallback className="bg-sidebar-primary/10 text-sidebar-primary text-xs font-bold">
                {userInitials}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="text-sm font-semibold text-sidebar-foreground truncate leading-tight">
                {user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : user.firstName || "User"}
              </p>
              <p className="text-[11px] text-sidebar-foreground/45 truncate">
                {roleLabel[roleData?.role || ""] || "User"}
              </p>
            </div>
            <button
              onClick={() => logout()}
              className="p-1.5 rounded-md text-sidebar-foreground/40 hover:text-destructive hover:bg-destructive/10 transition-colors group-data-[collapsible=icon]:hidden"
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
