import { DragEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '../api/client';
import { Page, STATUSES, Stats, Task, TaskStatus, User } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import NewTaskForm from '../components/NewTaskForm';
import { applyStatus, groupByStatus, isOverdue } from '../lib/tasks';

const priorityStyle = {
  LOW: 'bg-slate-100 text-slate-600',
  MEDIUM: 'bg-blue-100 text-blue-700',
  HIGH: 'bg-red-100 text-red-700',
} as const;

export default function Board() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isStaff = user?.role === 'ADMIN' || user?.role === 'MANAGER';
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [overColumn, setOverColumn] = useState<TaskStatus | null>(null);
  const [error, setError] = useState('');

  const tasksQuery = useQuery({
    queryKey: ['tasks'],
    queryFn: async () => (await api.get<Page<Task>>('/tasks?size=200')).data,
  });
  const stats = useQuery({
    queryKey: ['stats'],
    queryFn: async () => (await api.get<Stats>('/stats/summary')).data,
  });
  const users = useQuery({
    enabled: isStaff,
    queryKey: ['users'],
    queryFn: async () => (await api.get<Page<User>>('/users?size=200')).data,
  });

  // Optimistic status change: the card moves immediately, and snaps back if the API rejects it.
  const move = useMutation({
    mutationFn: ({ id, status }: { id: number; status: TaskStatus }) => api.patch(`/tasks/${id}/status`, { status }),
    onMutate: async ({ id, status }) => {
      setError('');
      await qc.cancelQueries({ queryKey: ['tasks'] });
      const previous = qc.getQueryData<Page<Task>>(['tasks']);
      qc.setQueryData<Page<Task>>(['tasks'], (old) => applyStatus(old, id, status));
      return { previous };
    },
    onError: (e, _vars, ctx) => {
      qc.setQueryData(['tasks'], ctx?.previous);
      setError(errorMessage(e));
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['stats'] });
    },
  });

  const reassign = useMutation({
    mutationFn: ({ id, assigneeId }: { id: number; assigneeId: number | null }) =>
      api.patch(`/tasks/${id}/assignee`, { assigneeId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
    onError: (e) => setError(errorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/tasks/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['stats'] });
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const all = tasksQuery.data?.content ?? [];
  const needle = search.trim().toLowerCase();
  const visible = needle ? all.filter((t) => t.title.toLowerCase().includes(needle)) : all;
  const groups = groupByStatus(visible, STATUSES.map((s) => s.key));

  function onDrop(e: DragEvent, status: TaskStatus) {
    e.preventDefault();
    setOverColumn(null);
    const id = Number(e.dataTransfer.getData('text/plain'));
    const task = all.find((t) => t.id === id);
    if (task && task.status !== status) move.mutate({ id, status });
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{isStaff ? 'All tasks' : 'My tasks'}</h1>
          {!isStaff && <p className="text-sm text-slate-500">You see the tasks assigned to you. Drag a card to update its status.</p>}
        </div>
        <div className="flex items-center gap-3">
          <input className="rounded border px-3 py-1.5 text-sm" placeholder="Search tasks" value={search}
                 onChange={(e) => setSearch(e.target.value)} />
          {isStaff && (
            <button className="rounded bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
                    onClick={() => setShowForm((s) => !s)}>
              {showForm ? 'Close' : 'New task'}
            </button>
          )}
        </div>
      </div>

      {stats.data && (
        <p className="mb-4 text-sm text-slate-600">
          {stats.data.total} tasks · {stats.data.byStatus.DONE} done · <span className={stats.data.overdue ? 'font-medium text-red-600' : ''}>{stats.data.overdue} overdue</span>
        </p>
      )}

      {isStaff && showForm && <NewTaskForm onDone={() => setShowForm(false)} />}
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      {tasksQuery.isLoading && <p className="text-slate-500">Loading tasks…</p>}
      {tasksQuery.isError && <p className="text-red-600">Could not load tasks.</p>}

      <div className="grid gap-4 md:grid-cols-4">
        {STATUSES.map(({ key, label }) => (
          <section key={key}
                   onDragOver={(e) => { e.preventDefault(); setOverColumn(key); }}
                   onDragLeave={() => setOverColumn(null)}
                   onDrop={(e) => onDrop(e, key)}
                   className={`min-h-[200px] rounded-lg border p-3 ${overColumn === key ? 'border-indigo-400 bg-indigo-50' : 'bg-slate-100'}`}>
            <h2 className="mb-3 flex justify-between text-sm font-semibold text-slate-700">
              {label}<span className="text-slate-400">{groups[key].length}</span>
            </h2>
            <div className="space-y-2">
              {groups[key].map((t) => (
                <article key={t.id} draggable
                         onDragStart={(e) => e.dataTransfer.setData('text/plain', String(t.id))}
                         className="cursor-grab rounded-md border bg-white p-3 shadow-sm active:cursor-grabbing">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-medium">{t.title}</h3>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${priorityStyle[t.priority]}`}>{t.priority}</span>
                  </div>
                  {t.description && <p className="mt-1 line-clamp-2 text-xs text-slate-500">{t.description}</p>}
                  {t.dueDate && (
                    <p className={`mt-2 text-xs ${isOverdue(t) ? 'font-medium text-red-600' : 'text-slate-500'}`}>
                      Due {t.dueDate}{isOverdue(t) ? ' (overdue)' : ''}
                    </p>
                  )}
                  {isStaff ? (
                    <div className="mt-2 flex items-center gap-2">
                      <select className="min-w-0 flex-1 rounded border px-1 py-0.5 text-xs" value={t.assignee?.id ?? ''}
                              onChange={(e) => reassign.mutate({ id: t.id, assigneeId: e.target.value ? Number(e.target.value) : null })}>
                        <option value="">Unassigned</option>
                        {users.data?.content.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                      </select>
                      <button className="text-xs text-red-600 hover:underline"
                              onClick={() => { if (confirm(`Delete "${t.title}"?`)) remove.mutate(t.id); }}>
                        Delete
                      </button>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-slate-400">Created by {t.createdBy.name}</p>
                  )}
                </article>
              ))}
              {groups[key].length === 0 && <p className="py-4 text-center text-xs text-slate-400">No tasks</p>}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
