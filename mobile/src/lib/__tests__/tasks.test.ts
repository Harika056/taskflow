import { describe, expect, it } from '@jest/globals';
import type { Task, User } from '../../api/types';
import { canChangeStatus, canManageTasks, isOverdue, isValidIsoDate, sortForToday, toIsoDate, withStatus } from '../tasks';

const member: User = { id: 2, name: 'Mia Member', email: 'mia@x.dev', role: 'MEMBER' };
const manager: User = { id: 3, name: 'Max Manager', email: 'max@x.dev', role: 'MANAGER' };

function task(over: Partial<Task> = {}): Task {
  return {
    id: 1,
    title: 'T',
    description: null,
    status: 'TODO',
    priority: 'MEDIUM',
    projectId: null,
    assignee: member,
    createdBy: manager,
    dueDate: null,
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
    ...over,
  };
}

const today = new Date(2026, 10, 28); // 28 Nov 2026

describe('role rules (match the backend)', () => {
  it('only managers and admins manage tasks', () => {
    expect(canManageTasks('ADMIN')).toBe(true);
    expect(canManageTasks('MANAGER')).toBe(true);
    expect(canManageTasks('MEMBER')).toBe(false);
  });

  it('members move only their own tasks', () => {
    expect(canChangeStatus(member, task())).toBe(true);
    expect(canChangeStatus(member, task({ assignee: manager }))).toBe(false);
    expect(canChangeStatus(member, task({ assignee: null }))).toBe(false);
    expect(canChangeStatus(manager, task({ assignee: member }))).toBe(true);
    expect(canChangeStatus(null, task())).toBe(false);
  });
});

describe('isOverdue', () => {
  it('is true only for past due dates on open tasks', () => {
    expect(isOverdue(task({ dueDate: '2026-11-27' }), today)).toBe(true);
    expect(isOverdue(task({ dueDate: '2026-11-28' }), today)).toBe(false);
    expect(isOverdue(task({ dueDate: '2026-11-27', status: 'DONE' }), today)).toBe(false);
    expect(isOverdue(task({ dueDate: null }), today)).toBe(false);
  });
});

describe('dates', () => {
  it('formats local dates as YYYY-MM-DD', () => {
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('rejects malformed or impossible dates', () => {
    expect(isValidIsoDate('2026-02-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('28-11-2026')).toBe(false);
    expect(isValidIsoDate('2026-1-5')).toBe(false);
  });
});

describe('sortForToday', () => {
  it('puts overdue first, then priority, then nearest due date', () => {
    const list = [
      task({ id: 1, priority: 'LOW', dueDate: '2026-12-01' }),
      task({ id: 2, priority: 'HIGH', dueDate: '2026-12-10' }),
      task({ id: 3, priority: 'LOW', dueDate: '2026-11-20' }), // overdue
      task({ id: 4, priority: 'HIGH', dueDate: '2026-12-02' }),
      task({ id: 5, priority: 'HIGH', dueDate: null }),
    ];
    expect(sortForToday(list, today).map((t) => t.id)).toEqual([3, 4, 2, 5, 1]);
  });

  it('does not mutate its input', () => {
    const list = [task({ id: 1, priority: 'LOW' }), task({ id: 2, priority: 'HIGH' })];
    sortForToday(list, today);
    expect(list.map((t) => t.id)).toEqual([1, 2]);
  });
});

describe('withStatus (optimistic update)', () => {
  it('changes only the matching task and returns a new array', () => {
    const list = [task({ id: 1 }), task({ id: 2 })];
    const next = withStatus(list, 2, 'DONE');
    expect(next.map((t) => t.status)).toEqual(['TODO', 'DONE']);
    expect(list[1].status).toBe('TODO');
    expect(next[0]).toBe(list[0]);
  });
});
