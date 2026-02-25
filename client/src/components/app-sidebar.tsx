import { Briefcase, LayoutDashboard, Users, AlertTriangle, ShieldCheck, ScrollText } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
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
          className="flex items-center gap-3"
          style={isActive ? {
            backgroundColor: 'hsl(221 83% 53%)',
            color: 'white',
            fontWeight: 500,
            borderRadius: '0.75rem',
            margin: '2px 8px',
            padding: '10px 16px',
            boxShadow: '0 4px 6px -1px rgba(37, 99, 235, 0.3)',
          } : {
            color: 'rgba(255, 255, 255, 0.9)',
            fontWeight: 400,
            borderRadius: '0.75rem',
            margin: '2px 8px',
            padding: '10px 16px',
          }}
        >
          <item.icon
            className="h-5 w-5"
            style={{ color: isActive ? 'white' : 'rgba(255, 255, 255, 0.7)' }}
          />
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
      <SidebarHeader className="border-b border-white/10 py-4 px-4">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'hsl(221 83% 53%)' }}>
            <ActivityIcon className="h-5 w-5" style={{ color: 'white' }} />
          </div>
          <div className="flex flex-col flex-1 overflow-hidden">
            <span className="truncate font-bold text-sm tracking-tight" style={{ color: 'white' }}>InfraTrack</span>
            <span className="truncate text-[10px] font-medium uppercase tracking-wider" style={{ color: 'rgba(255, 255, 255, 0.5)' }}>PMO System</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs uppercase tracking-wider font-semibold mt-4 mb-2 px-4" style={{ color: 'rgba(255, 255, 255, 0.4)' }}>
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
            <SidebarGroupLabel className="text-xs uppercase tracking-wider font-semibold mt-4 mb-2 px-4" style={{ color: 'rgba(255, 255, 255, 0.4)' }}>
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

function ActivityIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </svg>
  )
}
