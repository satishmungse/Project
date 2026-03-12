import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import type { Stage, CreateStageRequest, UpdateStageRequest } from "@shared/schema";

export function useProjectStages(projectId: number) {
  return useQuery<Stage[]>({
    queryKey: [api.stages.list.path, projectId],
    queryFn: async () => {
      const url = buildUrl(api.stages.list.path, { projectId });
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch stages");
      return res.json();
    },
    enabled: !!projectId,
  });
}

export function useCreateStage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ projectId, data }: { projectId: number; data: Omit<CreateStageRequest, "projectId"> }) => {
      const url = buildUrl(api.stages.create.path, { projectId });
      const res = await fetch(url, {
        method: api.stages.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to create stage");
      return res.json();
    },
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: [api.stages.list.path, projectId] });
      queryClient.invalidateQueries({ queryKey: [api.projects.get.path, projectId] });
    },
  });
}

export function useUpdateStage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, projectId, updates }: { id: number; projectId: number; updates: UpdateStageRequest }) => {
      const url = buildUrl(api.stages.update.path, { id });
      const res = await fetch(url, {
        method: api.stages.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to update stage");
      return res.json();
    },
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: [api.stages.list.path, projectId] });
      queryClient.invalidateQueries({ queryKey: [api.projects.get.path, projectId] });
    },
  });
}
