import { Badge } from "@/components/ui/badge";

export function RagBadge({ status }: { status: string }) {
  const getStyle = () => {
    switch (status?.toLowerCase()) {
      case "green": return "bg-emerald-500 text-white border-transparent";
      case "amber": return "bg-amber-400 text-amber-900 border-transparent";
      case "red": return "bg-rose-500 text-white border-transparent";
      default: return "bg-slate-200 text-slate-700 border-transparent dark:bg-slate-700 dark:text-slate-300";
    }
  };

  return (
    <Badge className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm ${getStyle()} no-default-hover-elevate`}>
      {status || "N/A"}
    </Badge>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const getStyle = () => {
    switch (status?.toLowerCase()) {
      case "completed": return "bg-emerald-500 text-white border-transparent";
      case "in progress": return "bg-sky-500 text-white border-transparent";
      case "delayed": return "bg-rose-500 text-white border-transparent";
      case "on hold": return "bg-amber-400 text-amber-900 border-transparent";
      case "cancelled": return "bg-slate-400 text-white border-transparent";
      default: return "bg-slate-200 text-slate-700 border-transparent dark:bg-slate-700 dark:text-slate-300";
    }
  };

  return (
    <Badge className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm ${getStyle()} no-default-hover-elevate`}>
      {status || "Pending"}
    </Badge>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  const getStyle = () => {
    switch (severity?.toLowerCase()) {
      case "critical": case "sla breach": return "bg-rose-500 text-white border-transparent";
      case "high": case "financial risk": return "bg-orange-500 text-white border-transparent";
      case "medium": case "at risk": return "bg-amber-400 text-amber-900 border-transparent";
      case "low": case "early warning": return "bg-sky-400 text-white border-transparent";
      default: return "bg-slate-200 text-slate-700 border-transparent dark:bg-slate-700 dark:text-slate-300";
    }
  };

  return (
    <Badge className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm ${getStyle()} no-default-hover-elevate`}>
      {severity}
    </Badge>
  );
}
