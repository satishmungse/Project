import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import type { Stakeholder, CreateStakeholderRequest, UpdateStakeholderRequest, ProjectStakeholder } from "@shared/schema";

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

export function useUpdateStakeholder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, updates }: { id: number; updates: UpdateStakeholderRequest }) => {
      const url = buildUrl(api.stakeholders.update.path, { id });
      const res = await fetch(url, {
        method: api.stakeholders.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to update stakeholder");
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.stakeholders.list.path] }),
  });
}

export function useDeleteStakeholder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const url = buildUrl(api.stakeholders.delete.path, { id });
      const res = await fetch(url, {
        method: api.stakeholders.delete.method,
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete stakeholder");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.stakeholders.list.path] }),
  });
}

export function useProjectStakeholders(projectId: number) {
  return useQuery<(ProjectStakeholder & { stakeholder: Stakeholder })[]>({
    queryKey: [api.projectStakeholders.list.path, projectId],
    queryFn: async () => {
      const url = buildUrl(api.projectStakeholders.list.path, { projectId });
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch project stakeholders");
      return res.json();
    },
    enabled: !!projectId,
  });
}

export function useAddProjectStakeholder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ projectId, data }: { projectId: number; data: { stakeholderId: number; responsibility: string; slaWorkingDays?: number; escalationLevel?: number } }) => {
      const url = buildUrl(api.projectStakeholders.add.path, { projectId });
      const res = await fetch(url, {
        method: api.projectStakeholders.add.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to add stakeholder to project");
      return res.json();
    },
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: [api.projectStakeholders.list.path, projectId] });
      queryClient.invalidateQueries({ queryKey: [api.projects.get.path, projectId] });
    },
  });
}

export function useRemoveProjectStakeholder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ projectId, stakeholderId }: { projectId: number; stakeholderId: number }) => {
      const url = buildUrl(api.projectStakeholders.remove.path, { projectId, stakeholderId });
      const res = await fetch(url, {
        method: api.projectStakeholders.remove.method,
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to remove stakeholder");
    },
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: [api.projectStakeholders.list.path, projectId] });
      queryClient.invalidateQueries({ queryKey: [api.projects.get.path, projectId] });
    },
  });
}
