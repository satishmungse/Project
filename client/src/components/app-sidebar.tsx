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
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
} from "@/components/ui/sidebar";

const navItems = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Projects", url: "/projects", icon: Briefcase },
  { title: "Stakeholders", url: "/stakeholders", icon: Users },
  { title: "Alerts", url: "/alerts", icon: AlertTriangle },
  { title: "Activity Logs", url: "/admin", icon: ScrollText, section: "admin" },
  { title: "Admin", url: "/admin", icon: ShieldCheck, adminOnly: true },
];

function NavItem({ item, isActive }: { item: typeof navItems[number]; isActive: boolean }) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={isActive}
        tooltip={item.title}
      >
        <Link
          href={item.url}
          className={`flex items-center gap-3 mx-2 my-1 px-4 py-3 rounded-xl transition-all duration-200 ${
            isActive
              ? 'bg-primary text-white font-medium shadow-md shadow-primary/30'
              : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
          }`}
        >
          <item.icon className={`h-5 w-5 ${isActive ? 'text-white' : 'text-sidebar-foreground/60'}`} />
          <span>{item.title}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function AppSidebar() {
  const [location] = useLocation();
  const { user } = useAuth();

  const { data: roleData } = useQuery<{ role: string }>({
    queryKey: ["/api/me/role"],
    enabled: !!user,
    retry: false,
  });

  const isAdmin = roleData?.role === "admin";

  const mainItems = navItems.filter((item) => !item.adminOnly && item.section !== "admin");
  const adminSectionItems = navItems.filter((item) => {
    if (item.adminOnly) return isAdmin;
    if (item.section === "admin") return true;
    return false;
  });

  return (
    <Sidebar variant="sidebar" collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border py-4 px-4">
        <div className="flex items-center gap-3">
          <img src={alNaboodahLogo} alt="Al Naboodah" className="h-10 w-auto object-contain" />
          <div className="flex flex-col flex-1 overflow-hidden">
            <span className="truncate font-bold text-sm tracking-tight text-sidebar-foreground">InfraTrack</span>
            <span className="truncate text-[10px] text-sidebar-foreground/50 font-medium uppercase tracking-wider">PMO System</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs uppercase tracking-wider font-semibold text-sidebar-foreground/40 mt-4 mb-2 px-4">
            Navigation
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainItems.map((item) => {
                const isActive = location === item.url || (item.url !== "/" && location.startsWith(item.url));
                return <NavItem key={item.title} item={item} isActive={isActive} />;
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {adminSectionItems.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-xs uppercase tracking-wider font-semibold text-sidebar-foreground/40 mt-4 mb-2 px-4">
              Administration
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {adminSectionItems.map((item) => {
                  const isActive = location === item.url;
                  return <NavItem key={item.title} item={item} isActive={isActive} />;
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
    </Sidebar>
  );
}
