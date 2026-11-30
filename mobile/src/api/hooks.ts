import {
  InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { withStatus } from '../lib/tasks';
import { api } from './client';
import type { Page, Project, Stats, Task, TaskRequest, TaskStatus, User } from './types';

const PAGE_SIZE = 20;

export const keys = {
  tasks: (filters: TaskFilters) => ['tasks', filters] as const,
  allTasks: ['tasks'] as const,
  task: (id: number) => ['task', id] as const,
  stats: ['stats'] as const,
  users: ['users'] as const,
  projects: ['projects'] as const,
  me: ['me'] as const,
};

export interface TaskFilters {
  status?: TaskStatus;
  q?: string;
  projectId?: number;
}

/** Paged task list. The backend scopes members to their own tasks, so the same call works for every role. */
export function useTasks(filters: TaskFilters) {
  return useInfiniteQuery({
    queryKey: keys.tasks(filters),
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const params: Record<string, string | number> = { page: pageParam, size: PAGE_SIZE };
      if (filters.status) params.status = filters.status;
      if (filters.q?.trim()) params.q = filters.q.trim();
      if (filters.projectId) params.projectId = filters.projectId;
      return (await api.get<Page<Task>>('/tasks', { params })).data;
    },
    getNextPageParam: (last) => (last.page + 1 < last.totalPages ? last.page + 1 : undefined),
  });
}

export function useTask(id: number, enabled = true) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: keys.task(id),
    enabled: enabled && id > 0,
    queryFn: async () => (await api.get<Task>(`/tasks/${id}`)).data,
    // Show the card's data instantly if the list already has it, then refresh in the background.
    placeholderData: () => findCachedTask(qc, id),
  });
}

export function useStats() {
  return useQuery({ queryKey: keys.stats, queryFn: async () => (await api.get<Stats>('/stats/summary')).data });
}

export function useUsers(enabled: boolean) {
  return useQuery({
    queryKey: keys.users,
    enabled,
    queryFn: async () => (await api.get<Page<User>>('/users', { params: { size: 100 } })).data.content,
  });
}

export function useProjects() {
  return useQuery({
    queryKey: keys.projects,
    queryFn: async () => (await api.get<Page<Project>>('/projects', { params: { size: 100 } })).data.content,
  });
}

type TaskPages = InfiniteData<Page<Task>>;

function findCachedTask(qc: ReturnType<typeof useQueryClient>, id: number): Task | undefined {
  for (const [, data] of qc.getQueriesData<TaskPages>({ queryKey: keys.allTasks })) {
    const hit = data?.pages.flatMap((p) => p.content).find((t) => t.id === id);
    if (hit) return hit;
  }
  return undefined;
}

/**
 * Moves a task to a new status. The UI updates immediately (optimistic update) across the list and detail
 * caches; if the API rejects the change, every cache is rolled back to its previous value.
 */
export function useSetStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: number; status: TaskStatus }) =>
      (await api.patch<Task>(`/tasks/${id}/status`, { status })).data,
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: keys.allTasks });
      await qc.cancelQueries({ queryKey: keys.task(id) });
      const lists = qc.getQueriesData<TaskPages>({ queryKey: keys.allTasks });
      const detail = qc.getQueryData<Task>(keys.task(id));
      lists.forEach(([key, data]) => {
        if (!data) return;
        qc.setQueryData<TaskPages>(key, {
          ...data,
          pages: data.pages.map((p) => ({ ...p, content: withStatus(p.content, id, status) })),
        });
      });
      if (detail) qc.setQueryData<Task>(keys.task(id), { ...detail, status });
      return { lists, detail };
    },
    onError: (_err, { id }, ctx) => {
      ctx?.lists.forEach(([key, data]) => qc.setQueryData(key, data));
      if (ctx?.detail) qc.setQueryData(keys.task(id), ctx.detail);
    },
    onSettled: (_data, _err, { id }) => {
      qc.invalidateQueries({ queryKey: keys.allTasks });
      qc.invalidateQueries({ queryKey: keys.task(id) });
      qc.invalidateQueries({ queryKey: keys.stats });
    },
  });
}

function useInvalidateAll() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: keys.allTasks });
    qc.invalidateQueries({ queryKey: keys.stats });
  };
}

export function useCreateTask() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (body: TaskRequest) => (await api.post<Task>('/tasks', body)).data,
    onSuccess: invalidate,
  });
}

export function useUpdateTask(id: number) {
  const qc = useQueryClient();
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (body: TaskRequest) => (await api.put<Task>(`/tasks/${id}`, body)).data,
    onSuccess: (task) => {
      qc.setQueryData(keys.task(id), task);
      invalidate();
    },
  });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/tasks/${id}`);
    },
    onSuccess: (_d, id) => {
      qc.removeQueries({ queryKey: keys.task(id) });
      invalidate();
    },
  });
}

export function useUpdateProfile() {
  return useMutation({
    mutationFn: async (name: string) => (await api.patch<User>('/users/me', { name })).data,
  });
}
