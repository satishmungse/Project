import { Briefcase, LayoutDashboard, Users, AlertTriangle, ShieldCheck, ScrollText } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import alNaboodahLogo from "@assets/Al_Naboodah_logo_(1)_1772034534270.png";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";

const mainNav = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Projects", url: "/projects", icon: Briefcase },
  { title: "Stakeholders", url: "/stakeholders", icon: Users },
  { title: "Alerts", url: "/alerts", icon: AlertTriangle },
];

const adminNav = [
  { title: "Activity Logs", url: "/admin", icon: ScrollText, adminOnly: false },
  { title: "Admin Panel", url: "/admin", icon: ShieldCheck, adminOnly: true },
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

  const visibleAdminNav = adminNav.filter((item) => !item.adminOnly || isAdmin);

  return (
    <Sidebar variant="sidebar" collapsible="icon">
      <SidebarHeader className="p-5 pb-6">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
            <img src={alNaboodahLogo} alt="Al Naboodah" className="h-8 w-8 object-contain" />
          </div>
          <div className="flex flex-col overflow-hidden">
            <span className="truncate font-bold text-[15px] tracking-tight text-white leading-tight">InfraTrack</span>
            <span className="truncate text-[11px] text-blue-300/70 font-medium tracking-wide">PMO System</span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent className="px-3">
        <SidebarGroup>
          <p className="text-[11px] uppercase tracking-widest font-semibold text-slate-400/80 px-3 mb-3">Main Menu</p>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-1">
              {mainNav.map((item) => {
                const isActive = location === item.url || (item.url !== "/" && location.startsWith(item.url));
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={isActive} tooltip={item.title}>
                      <Link
                        href={item.url}
                        data-testid={`nav-${item.title.toLowerCase().replace(/\s/g, '-')}`}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[14px] transition-all duration-150 ${
                          isActive
                            ? 'bg-blue-500 text-white font-semibold shadow-lg shadow-blue-500/25'
                            : 'text-slate-300 hover:bg-white/[0.08] hover:text-white'
                        }`}
                      >
                        <item.icon className={`h-[18px] w-[18px] flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <div className="mx-3 my-4 border-t border-white/[0.08]" />

        {visibleAdminNav.length > 0 && (
          <SidebarGroup>
            <p className="text-[11px] uppercase tracking-widest font-semibold text-slate-400/80 px-3 mb-3">Administration</p>
            <SidebarGroupContent>
              <SidebarMenu className="space-y-1">
                {visibleAdminNav.map((item) => {
                  const isActive = location === item.url;
                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild isActive={isActive} tooltip={item.title}>
                        <Link
                          href={item.url}
                          data-testid={`nav-${item.title.toLowerCase().replace(/\s/g, '-')}`}
                          className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[14px] transition-all duration-150 ${
                            isActive
                              ? 'bg-blue-500 text-white font-semibold shadow-lg shadow-blue-500/25'
                              : 'text-slate-300 hover:bg-white/[0.08] hover:text-white'
                          }`}
                        >
                          <item.icon className={`h-[18px] w-[18px] flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="p-4 border-t border-white/[0.08]">
        <div className="flex items-center gap-2 px-1">
          <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[12px] text-slate-400">System Online</span>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
