import { useState } from "react";
import { useAlerts, useResolveAlert } from "@/hooks/use-alerts";
import { SeverityBadge } from "@/components/ui-badges";
import { format } from "date-fns";
import { AlertTriangle, CheckCircle2, Filter, RefreshCw, ShieldCheck, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { api } from "@shared/routes";

export default function Alerts() {
  const { data: alerts, isLoading } = useAlerts();
  const { mutate: resolveAlert, isPending: isResolving } = useResolveAlert();
  const [filter, setFilter] = useState<"all" | "active" | "resolved">("active");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const runSlaCheck = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/alerts/run-sla-check");
      return res.json();
    },
    onSuccess: (data: { checkedProjects: number; alertsCreated: number }) => {
      queryClient.invalidateQueries({ queryKey: [api.alerts.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "SLA Check Complete",
        description: `Scanned ${data.checkedProjects} projects. ${data.alertsCreated > 0 ? `${data.alertsCreated} new alert(s) created.` : 'No new alerts.'}`,
      });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to run SLA check", variant: "destructive" });
    },
  });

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

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            data-testid="button-export-csv"
            onClick={() => {
              if (!alerts || alerts.length === 0) return;
              const escape = (val: string) => {
                if (val.includes(",") || val.includes('"') || val.includes("\n")) {
                  return '"' + val.replace(/"/g, '""') + '"';
                }
                return val;
              };
              const headers = ["Date", "Type", "Severity", "Message", "Project ID", "Resolved", "Resolved At"];
              const rows = alerts.map(a => [
                a.createdAt ? format(new Date(a.createdAt), "yyyy-MM-dd HH:mm:ss") : "",
                a.type,
                a.severity,
                a.message,
                String(a.projectId),
                a.isResolved ? "Yes" : "No",
                a.resolvedAt ? format(new Date(a.resolvedAt), "yyyy-MM-dd HH:mm:ss") : "",
              ]);
              const csvContent = [headers.map(escape).join(","), ...rows.map(r => r.map(escape).join(","))].join("\n");
              const bom = "\uFEFF";
              const blob = new Blob([bom + csvContent], { type: "text/csv;charset=utf-8;" });
              const url = URL.createObjectURL(blob);
              const a2 = document.createElement("a");
              a2.href = url;
              a2.download = `alerts_${format(new Date(), "yyyy-MM-dd")}.csv`;
              a2.click();
              URL.revokeObjectURL(url);
            }}
            disabled={!alerts || alerts.length === 0}
          >
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => runSlaCheck.mutate()}
            disabled={runSlaCheck.isPending}
            className="rounded-lg gap-2"
            data-testid="button-run-sla-check"
          >
            <RefreshCw className={`w-4 h-4 ${runSlaCheck.isPending ? 'animate-spin' : ''}`} />
            {runSlaCheck.isPending ? "Scanning..." : "Run SLA Check"}
          </Button>
          <div className="bg-card p-1 rounded-xl border shadow-sm flex items-center">
            <Button variant={filter === "all" ? "default" : "ghost"} size="sm" onClick={() => setFilter("all")} className="rounded-lg" data-testid="button-filter-all">All</Button>
            <Button variant={filter === "active" ? "default" : "ghost"} size="sm" onClick={() => setFilter("active")} className="rounded-lg" data-testid="button-filter-active">Active</Button>
            <Button variant={filter === "resolved" ? "default" : "ghost"} size="sm" onClick={() => setFilter("resolved")} className="rounded-lg" data-testid="button-filter-resolved">Resolved</Button>
          </div>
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
                {alerts?.length === 0 ? <ShieldCheck className="w-8 h-8 text-emerald-500" /> : <Filter className="w-8 h-8 text-muted-foreground/50" />}
              </div>
              {alerts?.length === 0 ? (
                <>
                  <p className="text-lg font-medium text-foreground">No alerts yet</p>
                  <p className="text-sm mt-1 max-w-md">Alerts are generated automatically when project stages approach or breach their SLA thresholds. Click "Run SLA Check" to scan all active projects now.</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => runSlaCheck.mutate()}
                    disabled={runSlaCheck.isPending}
                    className="mt-4 rounded-lg gap-2"
                    data-testid="button-run-sla-check-empty"
                  >
                    <RefreshCw className={`w-4 h-4 ${runSlaCheck.isPending ? 'animate-spin' : ''}`} />
                    {runSlaCheck.isPending ? "Scanning..." : "Run SLA Check"}
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-lg font-medium">No alerts match this filter</p>
                  <p className="text-sm">Try changing your filter criteria.</p>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
