import { FormEvent, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '../api/client';
import type { Page, Priority, User } from '../api/types';

const DRAFT_KEY = 'taskflow.newTaskDraft';
const empty = { title: '', description: '', priority: 'MEDIUM' as Priority, assigneeId: '', dueDate: '' };

function loadDraft() {
  try {
    return { ...empty, ...JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}') };
  } catch {
    return empty;
  }
}

export default function NewTaskForm({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  // The draft is kept in sessionStorage, so a forced re-login or reload does not lose what was typed.
  const [form, setForm] = useState(loadDraft);
  const [error, setError] = useState('');

  useEffect(() => {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(form));
  }, [form]);

  const { data: users } = useQuery({
    queryKey: ['users'],
    queryFn: async () => (await api.get<Page<User>>('/users?size=200')).data,
  });

  const create = useMutation({
    mutationFn: () =>
      api.post('/tasks', {
        title: form.title,
        description: form.description || null,
        priority: form.priority,
        assigneeId: form.assigneeId ? Number(form.assigneeId) : null,
        dueDate: form.dueDate || null,
      }),
    onSuccess: () => {
      sessionStorage.removeItem(DRAFT_KEY);
      qc.invalidateQueries({ queryKey: ['tasks'] });
      qc.invalidateQueries({ queryKey: ['stats'] });
      onDone();
    },
    onError: (e) => setError(errorMessage(e)),
  });

  const set = (k: keyof typeof empty, v: string) => setForm((f: typeof empty) => ({ ...f, [k]: v }));

  function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    create.mutate();
  }

  return (
    <form onSubmit={submit} className="mb-6 grid gap-3 rounded-lg border bg-white p-4 md:grid-cols-2">
      <input className="rounded border px-3 py-2 md:col-span-2" placeholder="Title" value={form.title}
             onChange={(e) => set('title', e.target.value)} required />
      <textarea className="rounded border px-3 py-2 md:col-span-2" placeholder="Description (optional)" rows={2}
                value={form.description} onChange={(e) => set('description', e.target.value)} />
      <select className="rounded border px-3 py-2" value={form.priority} onChange={(e) => set('priority', e.target.value)}>
        <option value="LOW">Low priority</option>
        <option value="MEDIUM">Medium priority</option>
        <option value="HIGH">High priority</option>
      </select>
      <select className="rounded border px-3 py-2" value={form.assigneeId} onChange={(e) => set('assigneeId', e.target.value)}>
        <option value="">Unassigned</option>
        {users?.content.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
      </select>
      <input className="rounded border px-3 py-2" type="date" value={form.dueDate} onChange={(e) => set('dueDate', e.target.value)} />
      <div className="flex items-center justify-end gap-3">
        {error && <span role="alert" className="text-sm text-red-600">{error}</span>}
        <button type="button" className="rounded border px-3 py-2" onClick={onDone}>Cancel</button>
        <button disabled={create.isPending} className="rounded bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
          Create task
        </button>
      </div>
    </form>
  );
}
