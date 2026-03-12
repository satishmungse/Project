import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import type { FinancialImpact } from "@shared/schema";

export function useProjectFinancialImpacts(projectId: number) {
  return useQuery<FinancialImpact[]>({
    queryKey: [api.financialImpacts.list.path, projectId],
    queryFn: async () => {
      const url = buildUrl(api.financialImpacts.list.path, { projectId });
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch financial impacts");
      return res.json();
    },
    enabled: !!projectId,
  });
}

export function useCreateFinancialImpact() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ projectId, data }: { projectId: number; data: { impactType: string; costPerDay?: string; totalCost: string; delayDays?: number; description?: string; isRecoverable?: boolean; stageId?: number } }) => {
      const url = buildUrl(api.financialImpacts.create.path, { projectId });
      const res = await fetch(url, {
        method: api.financialImpacts.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to create financial impact");
      return res.json();
    },
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: [api.financialImpacts.list.path, projectId] });
      queryClient.invalidateQueries({ queryKey: [api.projects.get.path, projectId] });
      queryClient.invalidateQueries({ queryKey: [api.dashboard.stats.path] });
    },
  });
}
