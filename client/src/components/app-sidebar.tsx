import { Briefcase, FolderKanban, LayoutDashboard, Users, AlertTriangle, ShieldCheck, ScrollText, UserPlus, BarChart3 } from "lucide-react";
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
  const { user } = useAuth();

  const { data: roleData } = useQuery<{ role: string }>({
    queryKey: ["/api/me/role"],
    enabled: !!user,
    retry: false,
  });

  const isAdmin = roleData?.role === "admin";
  const isPMO = roleData?.role === "pmo_manager" || isAdmin;

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-4 pb-2">
        <Link href="/" className="flex items-center gap-3 px-2">
          <div className="h-9 w-9 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
            <img src={alNaboodahLogo} alt="Al Naboodah" className="h-8 w-8 object-contain" />
          </div>
          <div className="flex flex-col overflow-hidden group-data-[collapsible=icon]:hidden">
            <span className="truncate font-bold text-[15px] tracking-tight text-white leading-tight">InfraTrack</span>
            <span className="truncate text-[11px] font-medium tracking-wide" style={{ color: 'hsl(213, 80%, 70%)' }}>PMO System</span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarSeparator className="mx-4 bg-white/10" />

      <SidebarContent className="px-2 pt-2">
        <SidebarGroup>
          <SidebarGroupLabel className="text-[11px] uppercase tracking-widest font-semibold px-3 mb-1" style={{ color: 'hsl(210, 20%, 55%)' }}>
            Main Menu
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNav.map((item) => {
                const isActive = location === item.url || (item.url !== "/" && location.startsWith(item.url));
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={isActive} tooltip={item.title} size="default">
                      <Link href={item.url} data-testid={`nav-${item.title.toLowerCase().replace(/\s/g, '-')}`}>
                        <item.icon />
                        <span>{item.title}</span>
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
            <SidebarSeparator className="mx-4 bg-white/10" />
            <SidebarGroup>
              <SidebarGroupLabel className="text-[11px] uppercase tracking-widest font-semibold px-3 mb-1" style={{ color: 'hsl(210, 20%, 55%)' }}>
                Administration
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={location === "/admin"} tooltip="Admin Panel" size="default">
                      <Link href="/admin" data-testid="nav-admin-panel">
                        <ShieldCheck />
                        <span>Admin Panel</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}
      </SidebarContent>

      <SidebarFooter className="p-4">
        {user && (
          <div className="flex items-center gap-3 px-2 group-data-[collapsible=icon]:justify-center">
            <div className="h-2 w-2 rounded-full bg-emerald-400 flex-shrink-0" />
            <span className="text-[12px] group-data-[collapsible=icon]:hidden" style={{ color: 'hsl(210, 20%, 55%)' }}>
              {user.firstName || 'User'} — Online
            </span>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
