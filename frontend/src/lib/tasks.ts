import type { Page, Task, TaskStatus } from '../api/types';

/** Returns a copy of the page with one task moved to a new status (used for optimistic updates). */
export function applyStatus(page: Page<Task> | undefined, id: number, status: TaskStatus): Page<Task> | undefined {
  if (!page) return page;
  return { ...page, content: page.content.map((t) => (t.id === id ? { ...t, status } : t)) };
}

/** Groups tasks by status, keeping the given column order. */
export function groupByStatus(tasks: Task[], order: TaskStatus[]): Record<TaskStatus, Task[]> {
  const groups = Object.fromEntries(order.map((s) => [s, [] as Task[]])) as Record<TaskStatus, Task[]>;
  for (const t of tasks) groups[t.status].push(t);
  return groups;
}

export function isOverdue(task: Task, today = new Date()): boolean {
  if (!task.dueDate || task.status === 'DONE') return false;
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return new Date(task.dueDate + 'T00:00:00') < midnight;
}
