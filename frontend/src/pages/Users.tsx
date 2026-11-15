import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, errorMessage } from '../api/client';
import type { Page, Role, User } from '../api/types';
import { useAuth } from '../auth/AuthContext';

const ROLES: Role[] = ['ADMIN', 'MANAGER', 'MEMBER'];

export default function Users() {
  const qc = useQueryClient();
  const { user: me } = useAuth();
  const [error, setError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => (await api.get<Page<User>>('/users?size=200')).data,
  });

  const changeRole = useMutation({
    mutationFn: ({ id, role }: { id: number; role: Role }) => api.patch(`/users/${id}/role`, { role }),
    onSuccess: () => { setError(''); qc.invalidateQueries({ queryKey: ['users'] }); },
    onError: (e) => setError(errorMessage(e)),
  });

  if (isLoading) return <p className="text-slate-500">Loading users…</p>;

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold">Users</h1>
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      <div className="overflow-hidden rounded-lg border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600">
            <tr><th className="px-4 py-2">Name</th><th className="px-4 py-2">Email</th><th className="px-4 py-2">Role</th></tr>
          </thead>
          <tbody>
            {data?.content.map((u) => (
              <tr key={u.id} className="border-t">
                <td className="px-4 py-2">{u.name}</td>
                <td className="px-4 py-2">{u.email}</td>
                <td className="px-4 py-2">
                  <select className="rounded border px-2 py-1" value={u.role} disabled={u.id === me?.id}
                          onChange={(e) => changeRole.mutate({ id: u.id, role: e.target.value as Role })}>
                    {ROLES.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
