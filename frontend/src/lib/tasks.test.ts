import { describe, expect, it } from 'vitest';
import type { Page, Task } from '../api/types';
import { applyStatus, groupByStatus, isOverdue } from './tasks';

const user = { id: 1, name: 'A', email: 'a@x.dev', role: 'MEMBER' as const };
const task = (id: number, status: Task['status'], dueDate: string | null = null): Task => ({
  id, title: `t${id}`, description: null, status, priority: 'MEDIUM', projectId: null,
  assignee: user, createdBy: user, dueDate, createdAt: '', updatedAt: '',
});
const page = (content: Task[]): Page<Task> => ({ content, page: 0, size: 50, totalElements: content.length, totalPages: 1 });

describe('applyStatus', () => {
  it('moves only the matching task and does not mutate the input', () => {
    const before = page([task(1, 'TODO'), task(2, 'TODO')]);
    const after = applyStatus(before, 1, 'DONE')!;
    expect(after.content.map((t) => t.status)).toEqual(['DONE', 'TODO']);
    expect(before.content[0].status).toBe('TODO');
  });
  it('passes undefined through', () => {
    expect(applyStatus(undefined, 1, 'DONE')).toBeUndefined();
  });
});

describe('groupByStatus', () => {
  it('creates every column, even empty ones', () => {
    const g = groupByStatus([task(1, 'DONE')], ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']);
    expect(Object.keys(g)).toEqual(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']);
    expect(g.DONE).toHaveLength(1);
    expect(g.TODO).toHaveLength(0);
  });
});

describe('isOverdue', () => {
  const today = new Date(2026, 10, 15);
  it('is true for past due dates that are not done', () => {
    expect(isOverdue(task(1, 'TODO', '2026-11-14'), today)).toBe(true);
  });
  it('is false for done tasks, today and future dates, and missing dates', () => {
    expect(isOverdue(task(1, 'DONE', '2026-11-01'), today)).toBe(false);
    expect(isOverdue(task(1, 'TODO', '2026-11-15'), today)).toBe(false);
    expect(isOverdue(task(1, 'TODO', '2026-12-01'), today)).toBe(false);
    expect(isOverdue(task(1, 'TODO', null), today)).toBe(false);
  });
});
