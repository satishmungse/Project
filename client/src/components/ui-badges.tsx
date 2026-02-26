import { Badge } from "@/components/ui/badge";

export function RagBadge({ status }: { status: string }) {
  const getStyle = () => {
    switch (status?.toLowerCase()) {
      case "green": return "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
      case "amber": return "bg-amber-500/20 text-amber-400 border-amber-500/30";
      case "red": return "bg-rose-500/20 text-rose-400 border-rose-500/30";
      default: return "bg-white/10 text-white/50 border-white/10";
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
      case "completed": return "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
      case "in progress": return "bg-sky-500/20 text-sky-400 border-sky-500/30";
      case "delayed": return "bg-rose-500/20 text-rose-400 border-rose-500/30";
      case "on hold": return "bg-amber-500/20 text-amber-400 border-amber-500/30";
      case "cancelled": return "bg-white/10 text-white/40 border-white/10";
      default: return "bg-white/10 text-white/50 border-white/10";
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
      case "critical": case "sla breach": return "bg-rose-500/20 text-rose-400 border-rose-500/30";
      case "high": case "financial risk": return "bg-orange-500/20 text-orange-400 border-orange-500/30";
      case "medium": case "at risk": return "bg-amber-500/20 text-amber-400 border-amber-500/30";
      case "low": case "early warning": return "bg-sky-500/20 text-sky-400 border-sky-500/30";
      default: return "bg-white/10 text-white/50 border-white/10";
    }
  };

  return (
    <Badge className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm ${getStyle()} no-default-hover-elevate`}>
      {severity}
    </Badge>
  );
}
