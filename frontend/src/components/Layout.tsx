import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

const badge: Record<string, string> = {
  ADMIN: 'bg-rose-100 text-rose-700',
  MANAGER: 'bg-amber-100 text-amber-700',
  MEMBER: 'bg-sky-100 text-sky-700',
};

export default function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <nav className="flex items-center gap-6">
            <span className="text-lg font-bold">TaskBoard</span>
            <Link className="text-sm text-slate-600 hover:text-slate-900" to="/">Board</Link>
            {user?.role === 'ADMIN' && (
              <Link className="text-sm text-slate-600 hover:text-slate-900" to="/users">Users</Link>
            )}
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <span>{user?.name}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge[user?.role ?? 'MEMBER']}`}>
              {user?.role}
            </span>
            <button className="rounded border px-3 py-1 hover:bg-slate-100" onClick={logout}>Log out</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
