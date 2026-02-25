import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import type { Stakeholder, CreateStakeholderRequest, UpdateStakeholderRequest } from "@shared/schema";

export function useStakeholders() {
  return useQuery<Stakeholder[]>({
    queryKey: [api.stakeholders.list.path],
    queryFn: async () => {
      const res = await fetch(api.stakeholders.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch stakeholders");
      return res.json();
    },
  });
}

export function useCreateStakeholder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateStakeholderRequest) => {
      const res = await fetch(api.stakeholders.create.path, {
        method: api.stakeholders.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to create stakeholder");
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.stakeholders.list.path] }),
  });
}
