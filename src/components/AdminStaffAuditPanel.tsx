import { useEffect, useState, type SyntheticEvent } from 'react';
import { Shield, Trash2 } from 'lucide-react';
import { ROLE_LABELS, ROLE_PERMISSIONS, type AdminRole } from '../lib/admin';
import { readApiError } from '../lib/apiError';
import { Skeleton } from './ui/skeleton';
import { StatusSelect, type StatusOption } from './ui/StatusSelect';

interface StaffRow {
  id: string;
  email: string;
  role: string;
  active: boolean;
  created_at: string;
}

interface AuditRow {
  id: string;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  created_at: string;
}

const ROLE_OPTIONS: StatusOption<string>[] = [
  { value: 'super_admin', label: 'Super Admin', badgeClass: 'bg-neutral-900 text-white border-neutral-900', dotClass: 'bg-white' },
  { value: 'store_admin', label: 'Store Admin', badgeClass: 'bg-red-50 text-[var(--color-primary)] border-red-200', dotClass: 'bg-[var(--color-primary)]' },
  { value: 'order_manager', label: 'Order Manager', badgeClass: 'bg-sky-50 text-sky-800 border-sky-200', dotClass: 'bg-sky-600' },
  { value: 'product_manager', label: 'Product Manager', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200', dotClass: 'bg-emerald-600' },
  { value: 'marketing_manager', label: 'Marketing Manager', badgeClass: 'bg-amber-50 text-amber-900 border-amber-200', dotClass: 'bg-amber-500' },
];

export default function AdminStaffAuditPanel({ showMatrix = false }: { showMatrix?: boolean }) {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('order_manager');
  const [busy, setBusy] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/admin/staff').then((r) => r.json()).then((j) => Array.isArray(j.items) && setStaff(j.items)).catch(() => { }),
      fetch('/api/admin/audit').then((r) => r.json()).then((j) => Array.isArray(j.items) && setLogs(j.items)).catch(() => { }),
    ]).finally(() => setLoading(false));
  }, []);

  async function handleAddStaff(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setStaffError(null);
    try {
      const res = await fetch('/api/admin/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password, role }),
      });
      if (!res.ok) {
        setStaffError(await readApiError(res, 'Could not create staff account'));
        return;
      }
      const json = await res.json();
      if (json.staff) {
        setStaff((prev) => [json.staff, ...prev.filter((s) => s.email !== json.staff.email)]);
        setEmail('');
        setPassword('');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveStaff(id: string) {
    setStaff((prev) => prev.filter((s) => s.id !== id));
    await fetch('/api/admin/staff', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    }).catch(() => { });
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[var(--color-border)] bg-white p-5">
          <div className="flex items-center gap-2 border-b border-[var(--color-border)] pb-3">
            <Shield className="h-4 w-4 text-[var(--color-primary)]" />
            <h3 className="font-display text-xl font-black text-[var(--color-ink-strong)]">
              Staff Roles (RBAC)
            </h3>
          </div>

          <form onSubmit={handleAddStaff} className="mt-4 space-y-2 text-xs">
            {staffError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-semibold text-[var(--color-primary)]">
                {staffError}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@vectr.in"
                className="min-w-[150px] flex-1 rounded-md border border-[var(--color-border)] px-3 py-1.5"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 chars)"
                className="min-w-[140px] flex-1 rounded-md border border-[var(--color-border)] px-3 py-1.5"
              />
              <StatusSelect value={role} options={ROLE_OPTIONS} ariaLabel="Staff role" onChange={setRole} />
              <button type="submit" disabled={busy} className="btn-primary px-4 py-1.5 text-xs">
                {busy ? 'Creating...' : 'Create & Assign'}
              </button>
            </div>
          </form>

          <div className="mt-4 divide-y divide-[var(--color-border)] text-xs">
            {loading ? (
              <div className="space-y-2.5 py-3">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-3/4" />
              </div>
            ) : staff.length === 0 ? (
              <p className="py-4 text-[var(--color-muted)]">No staff roles assigned yet.</p>
            ) : (
              staff.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-[var(--color-ink-strong)]">{s.email}</p>
                    <p className="text-[11px] uppercase text-[var(--color-muted)]">{s.role.replace('_', ' ')}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRemoveStaff(s.id)}
                    aria-label={`Remove ${s.email}`}
                    className="rounded p-1 text-[var(--color-muted)] hover:text-[var(--color-primary)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--color-border)] bg-white p-5">
          <h3 className="font-display border-b border-[var(--color-border)] pb-3 text-xl font-black text-[var(--color-ink-strong)]">
            Recent Admin Audit Trail
          </h3>
          <div className="mt-3 max-h-72 divide-y divide-[var(--color-border)] overflow-y-auto text-xs">
            {loading ? (
              <div className="space-y-2.5 py-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-5/6" />
              </div>
            ) : logs.length === 0 ? (
              <p className="py-4 text-[var(--color-muted)]">No audit events recorded yet.</p>
            ) : (
              logs.map((l) => (
                <div key={l.id} className="py-2.5">
                  <div className="flex justify-between">
                    <span className="font-mono font-bold text-[var(--color-ink-strong)]">{l.action}</span>
                    <span className="text-[10px] text-[var(--color-muted)]">
                      {new Date(l.created_at).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--color-muted)]">
                    {l.actor_email} · {l.entity_type} {l.entity_id ? `(${l.entity_id.slice(0, 8)})` : ''}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {showMatrix && (
        <div className="rounded-xl border border-[var(--color-border)] bg-white p-5">
          <div className="border-b border-[var(--color-border)] pb-3">
            <h3 className="font-display text-xl font-black text-[var(--color-ink-strong)]">
              Role Permission Matrix
            </h3>
            <p className="mt-0.5 text-xs text-[var(--color-muted)]">
              Routes and admin actions permitted for each staff role.
            </p>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-[10px] font-bold uppercase tracking-wider text-[var(--color-muted)]">
                  <th className="py-2.5 pr-4">Role</th>
                  <th className="py-2.5">Permitted Sections</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {(Object.keys(ROLE_PERMISSIONS) as AdminRole[]).map((rKey) => (
                  <tr key={rKey}>
                    <td className="py-3 pr-4 font-bold whitespace-nowrap text-[var(--color-ink-strong)]">
                      {ROLE_LABELS[rKey]}
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {ROLE_PERMISSIONS[rKey].map((sec) => (
                          <span
                            key={sec}
                            className="rounded-md bg-[var(--color-surface)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[var(--color-ink)]"
                          >
                            {sec}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
