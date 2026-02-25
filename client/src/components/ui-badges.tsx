import { Badge } from "@/components/ui/badge";
import { CircleIcon } from "lucide-react";

export function RagBadge({ status }: { status: string }) {
  const getColors = () => {
    switch (status?.toLowerCase()) {
      case "green": return "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800";
      case "amber": return "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800";
      case "red": return "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800";
      default: return "bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-400";
    }
  };

  const getDotColor = () => {
    switch (status?.toLowerCase()) {
      case "green": return "fill-green-500 text-green-500";
      case "amber": return "fill-amber-500 text-amber-500";
      case "red": return "fill-red-500 text-red-500";
      default: return "fill-slate-500 text-slate-500";
    }
  };

  return (
    <Badge variant="outline" className={`font-medium gap-1.5 py-1 ${getColors()} no-default-hover-elevate`}>
      <CircleIcon className={`w-2.5 h-2.5 ${getDotColor()}`} />
      {status || "Unknown"}
    </Badge>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const getColors = () => {
    switch (status?.toLowerCase()) {
      case "completed": return "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400";
      case "in progress": return "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400";
      case "delayed": return "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400";
      case "on hold": return "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400";
      default: return "bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-400";
    }
  };

  return (
    <Badge variant="outline" className={`font-semibold ${getColors()} no-default-hover-elevate`}>
      {status || "Pending"}
    </Badge>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  const getColors = () => {
    switch (severity?.toLowerCase()) {
      case "sla breach": return "bg-red-500 text-white border-red-600";
      case "financial risk": return "bg-purple-500 text-white border-purple-600";
      case "at risk": return "bg-amber-500 text-white border-amber-600";
      case "early warning": return "bg-yellow-400 text-yellow-900 border-yellow-500";
      default: return "bg-slate-200 text-slate-800 border-slate-300";
    }
  };

  return (
    <Badge className={`font-bold uppercase tracking-wider text-[10px] ${getColors()} no-default-hover-elevate`}>
      {severity}
    </Badge>
  );
}
