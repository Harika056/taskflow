import type { Priority, Role, Task, TaskStatus, User } from '../api/types';

/** Managers and admins can create, edit, reassign and delete tasks. Same rule as the backend. */
export const canManageTasks = (role: Role | undefined) => role === 'ADMIN' || role === 'MANAGER';

/** Members may move only tasks assigned to them; managers and admins may move any task. */
export function canChangeStatus(user: User | null, task: Task): boolean {
  if (!user) return false;
  if (canManageTasks(user.role)) return true;
  return task.assignee?.id === user.id;
}

/** A task is overdue when its due date is before today and it is not done. */
export function isOverdue(task: Pick<Task, 'dueDate' | 'status'>, today: Date = new Date()): boolean {
  if (!task.dueDate || task.status === 'DONE') return false;
  return task.dueDate < toIsoDate(today);
}

/** Formats a local date as YYYY-MM-DD (the format the API uses for dueDate). */
export function toIsoDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** Validates a YYYY-MM-DD string that is also a real calendar date. */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

/** "Due 12 Dec" style label for cards. */
export function dueLabel(dueDate: string | null): string | null {
  if (!dueDate) return null;
  const [y, m, d] = dueDate.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d} ${months[m - 1]}${y !== new Date().getFullYear() ? ` ${y}` : ''}`;
}

const PRIORITY_RANK: Record<Priority, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };

/** Overdue first, then by priority, then by nearest due date. */
export function sortForToday(tasks: Task[], today: Date = new Date()): Task[] {
  return [...tasks].sort((a, b) => {
    const od = Number(isOverdue(b, today)) - Number(isOverdue(a, today));
    if (od) return od;
    const pr = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (pr) return pr;
    return (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31');
  });
}

/** Applies a status change to a cached page of tasks (used for optimistic updates). */
export function withStatus<T extends { id: number; status: TaskStatus }>(items: T[], id: number, status: TaskStatus): T[] {
  return items.map((t) => (t.id === id ? { ...t, status } : t));
}
