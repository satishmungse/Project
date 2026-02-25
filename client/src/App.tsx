import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import NotFound from "@/pages/not-found";

import Dashboard from "@/pages/dashboard";
import ProjectsList from "@/pages/projects";
import ProjectDetails from "@/pages/projects/details";
import Stakeholders from "@/pages/stakeholders";
import Alerts from "@/pages/alerts";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard}/>
      <Route path="/projects" component={ProjectsList}/>
      <Route path="/projects/:id" component={ProjectDetails}/>
      <Route path="/stakeholders" component={Stakeholders}/>
      <Route path="/alerts" component={Alerts}/>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const style = {
    "--sidebar-width": "18rem",
    "--sidebar-width-icon": "4rem",
  } as React.CSSProperties;

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <SidebarProvider defaultOpen={true} style={style}>
          <div className="flex h-screen w-full bg-background overflow-hidden">
            <AppSidebar />
            <div className="flex flex-col flex-1 min-w-0">
              <header className="h-16 flex items-center px-4 border-b border-border/50 bg-background/80 backdrop-blur-md z-10 sticky top-0">
                <SidebarTrigger className="hover-elevate hover:bg-accent/50 p-2 rounded-lg" />
                <div className="ml-auto flex items-center gap-4">
                  {/* Additional header items could go here */}
                </div>
              </header>
              <main className="flex-1 overflow-y-auto bg-background/50 scroll-smooth">
                <Router />
              </main>
            </div>
          </div>
        </SidebarProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
