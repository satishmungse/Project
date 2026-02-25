import { useState } from "react";
import { useAlerts, useResolveAlert } from "@/hooks/use-alerts";
import { SeverityBadge } from "@/components/ui-badges";
import { format } from "date-fns";
import { AlertTriangle, CheckCircle2, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

export default function Alerts() {
  const { data: alerts, isLoading } = useAlerts();
  const { mutate: resolveAlert, isPending: isResolving } = useResolveAlert();
  const [filter, setFilter] = useState<"all" | "active" | "resolved">("active");

  const filtered = alerts?.filter(a => {
    if (filter === "active") return !a.isResolved;
    if (filter === "resolved") return a.isResolved;
    return true;
  }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto space-y-8 animate-in fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground">System Alerts</h1>
          <p className="text-muted-foreground mt-1">Monitor SLA breaches and project risks.</p>
        </div>

        <div className="bg-card p-1 rounded-xl border shadow-sm flex items-center">
          <Button variant={filter === "all" ? "default" : "ghost"} size="sm" onClick={() => setFilter("all")} className="rounded-lg">All</Button>
          <Button variant={filter === "active" ? "default" : "ghost"} size="sm" onClick={() => setFilter("active")} className="rounded-lg">Active</Button>
          <Button variant={filter === "resolved" ? "default" : "ghost"} size="sm" onClick={() => setFilter("resolved")} className="rounded-lg">Resolved</Button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered?.map(alert => (
            <div 
              key={alert.id} 
              className={`p-5 md:p-6 rounded-2xl border transition-all duration-300 flex flex-col md:flex-row gap-5 items-start md:items-center shadow-sm
                ${alert.isResolved 
                  ? 'bg-muted/30 border-muted opacity-80' 
                  : 'bg-card hover:shadow-md hover:border-foreground/20'}`}
            >
              <div className={`p-3 rounded-xl shrink-0 ${alert.isResolved ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
                {alert.isResolved ? <CheckCircle2 className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
              </div>
              
              <div className="flex-1 space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <SeverityBadge severity={alert.severity} />
                  <span className="text-xs font-semibold text-muted-foreground">Project #{alert.projectId}</span>
                  <span className="text-xs text-muted-foreground">• {format(new Date(alert.createdAt), 'MMM dd, yyyy HH:mm')}</span>
                </div>
                <h3 className="font-bold text-lg text-foreground leading-tight">{alert.type}</h3>
                <p className="text-sm text-muted-foreground line-clamp-2">{alert.message}</p>
              </div>

              {!alert.isResolved && (
                <Button 
                  variant="outline" 
                  className="shrink-0 rounded-xl hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 w-full md:w-auto"
                  onClick={() => resolveAlert(alert.id)}
                  disabled={isResolving}
                >
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  Mark Resolved
                </Button>
              )}
            </div>
          ))}
          {filtered?.length === 0 && (
            <div className="py-20 text-center text-muted-foreground bg-accent/20 rounded-3xl border border-dashed flex flex-col items-center">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
                <Filter className="w-8 h-8 text-muted-foreground/50" />
              </div>
              <p className="text-lg font-medium">No alerts found</p>
              <p className="text-sm">Try changing your filter criteria.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
