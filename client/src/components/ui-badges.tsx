import { Badge } from "@/components/ui/badge";

export function RagBadge({ status }: { status: string }) {
  const getStyle = () => {
    switch (status?.toLowerCase()) {
      case "green": return "bg-emerald-100 text-emerald-700 border-emerald-200";
      case "amber": return "bg-amber-100 text-amber-700 border-amber-200";
      case "red": return "bg-rose-100 text-rose-700 border-rose-200";
      default: return "bg-gray-100 text-gray-500 border-gray-200";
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
      case "completed": return "bg-emerald-100 text-emerald-700 border-emerald-200";
      case "in progress": return "bg-sky-100 text-sky-700 border-sky-200";
      case "delayed": return "bg-rose-100 text-rose-700 border-rose-200";
      case "on hold": return "bg-amber-100 text-amber-700 border-amber-200";
      case "cancelled": return "bg-gray-100 text-gray-500 border-gray-200";
      default: return "bg-gray-100 text-gray-500 border-gray-200";
    }
  };

  return (
    <Badge className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm ${getStyle()} no-default-hover-elevate`}>
      {status || "Pending"}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  const getStyle = () => {
    switch (priority?.toLowerCase()) {
      case "critical": return "bg-rose-100 text-rose-700 border-rose-200";
      case "high": return "bg-orange-100 text-orange-700 border-orange-200";
      case "medium": return "bg-amber-100 text-amber-700 border-amber-200";
      case "low": return "bg-sky-100 text-sky-700 border-sky-200";
      default: return "bg-gray-100 text-gray-500 border-gray-200";
    }
  };

  return (
    <Badge className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm ${getStyle()} no-default-hover-elevate`}>
      {priority || "N/A"}
    </Badge>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  const getStyle = () => {
    switch (severity?.toLowerCase()) {
      case "critical": case "sla breach": return "bg-rose-100 text-rose-700 border-rose-200";
      case "high": case "financial risk": return "bg-orange-100 text-orange-700 border-orange-200";
      case "medium": case "at risk": return "bg-amber-100 text-amber-700 border-amber-200";
      case "low": case "early warning": return "bg-sky-100 text-sky-700 border-sky-200";
      default: return "bg-gray-100 text-gray-500 border-gray-200";
    }
  };

  return (
    <Badge className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm ${getStyle()} no-default-hover-elevate`}>
      {severity}
    </Badge>
  );
}
