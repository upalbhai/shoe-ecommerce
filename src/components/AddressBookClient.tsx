import { readApiError } from '../lib/apiError';
import { useState, type SyntheticEvent } from 'react';
import { Check, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react';
import { INDIAN_STATES, type AddressRecord } from '../lib/orders';
import AsyncSelect, { type AsyncSelectOption } from './ui/AsyncSelect';
import { StatusSelect, type StatusOption } from './ui/StatusSelect';

interface AddressBookClientProps {
  initialAddresses: AddressRecord[];
}

const LABEL_OPTIONS: StatusOption<'Home' | 'Work' | 'Other'>[] = [
  {
    value: 'Home',
    label: 'Home',
    badgeClass: 'bg-neutral-100 text-[var(--color-ink-strong)] border-neutral-200',
    dotClass: 'bg-[var(--color-ink-strong)]',
  },
  {
    value: 'Work',
    label: 'Work',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    dotClass: 'bg-sky-600',
  },
  {
    value: 'Other',
    label: 'Other',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
    dotClass: 'bg-amber-500',
  },
];

const STATE_OPTIONS: AsyncSelectOption[] = INDIAN_STATES.map((s) => ({
  _id: s,
  id: s,
  name: s,
  label: s,
}));

export default function AddressBookClient({ initialAddresses }: AddressBookClientProps) {
  const [addresses, setAddresses] = useState<AddressRecord[]>(initialAddresses);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState<'Home' | 'Work' | 'Other'>('Home');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Maharashtra');
  const [pincode, setPincode] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openNew() {
    setEditingId(null);
    setLabel('Home');
    setFullName('');
    setPhone('');
    setLine1('');
    setLine2('');
    setCity('');
    setStateName('Maharashtra');
    setPincode('');
    setIsDefault(addresses.length === 0);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(a: AddressRecord) {
    setEditingId(a.id);
    setLabel((a.label === 'Work' || a.label === 'Other' ? a.label : 'Home'));
    setFullName(a.full_name);
    setPhone(a.phone);
    setLine1(a.line1);
    setLine2(a.line2 ?? '');
    setCity(a.city);
    setStateName(a.state);
    setPincode(a.pincode);
    setIsDefault(a.is_default);
    setError(null);
    setModalOpen(true);
  }

  async function handleSave(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/addresses', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          label,
          full_name: fullName.trim(),
          phone: phone.trim(),
          line1: line1.trim(),
          line2: line2.trim() || null,
          city: city.trim(),
          state: stateName.trim(),
          pincode: pincode.trim(),
          is_default: isDefault,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save address');

      const saved = json.address as AddressRecord;
      setAddresses((list) => {
        const mapped = editingId
          ? list.map((item) => (item.id === editingId ? saved : item))
          : [saved, ...list];
        return saved.is_default
          ? mapped.map((item) => (item.id === saved.id ? item : { ...item, is_default: false }))
          : mapped;
      });
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save address');
    } finally {
      setBusy(false);
    }
  }

  async function handleSetDefault(id: string) {
    const prev = addresses;
    setAddresses((list) => list.map((a) => ({ ...a, is_default: a.id === id })));
    try {
      const res = await fetch('/api/addresses', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, is_default: true }),
      });
      if (!res.ok) throw new Error(await readApiError(res, 'Failed'));
    } catch {
      setAddresses(prev);
    }
  }

  async function handleDelete(id: string) {
    const prev = addresses;
    setAddresses((list) => list.filter((a) => a.id !== id));
    try {
      const res = await fetch('/api/addresses', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) throw new Error(await readApiError(res, 'Failed'));
    } catch {
      setAddresses(prev);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--color-muted)]">
          Store shipping addresses for faster 1-click checkout across India.
        </p>
        <button type="button" onClick={openNew} className="btn-outline px-4 py-2 text-xs">
          <Plus className="h-3.5 w-3.5" />
          Add Address
        </button>
      </div>

      {addresses.length === 0 ? (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
          <MapPin className="mx-auto h-7 w-7 text-[var(--color-subtle)]" />
          <p className="mt-2 text-sm text-[var(--color-muted)]">No saved addresses yet.</p>
          <button type="button" onClick={openNew} className="btn-dark mt-4 px-4 py-2 text-xs">
            Add Delivery Address
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className={`flex flex-col justify-between rounded-xl border p-4 text-xs ${
                addr.is_default
                  ? 'border-[var(--color-ink-strong)] bg-white'
                  : 'border-[var(--color-border)] bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-[var(--color-surface)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--color-ink-strong)]">
                    {addr.label}
                  </span>
                  {addr.is_default ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                      <Check className="h-3 w-3" />
                      Default
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleSetDefault(addr.id)}
                      className="text-[11px] font-semibold text-[var(--color-muted)] hover:text-[var(--color-ink-strong)]"
                    >
                      Set Default
                    </button>
                  )}
                </div>

                <p className="mt-2.5 text-sm font-bold text-[var(--color-ink-strong)]">
                  {addr.full_name}
                </p>
                <p className="mt-1 text-[var(--color-ink)]">
                  {addr.line1}
                  {addr.line2 ? `, ${addr.line2}` : ''}
                </p>
                <p className="text-[var(--color-ink)]">
                  {addr.city}, {addr.state} — {addr.pincode}
                </p>
                <p className="mt-1 font-mono text-[11px] text-[var(--color-muted)]">
                  +91 {addr.phone}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                <button
                  type="button"
                  onClick={() => openEdit(addr)}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-ink)] hover:border-[var(--color-ink-strong)]"
                >
                  <Pencil className="h-3 w-3" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(addr.id)}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-muted)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="font-display text-2xl font-black text-[var(--color-ink-strong)]">
                {editingId ? 'Edit Address' : 'New Delivery Address'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close address dialog"
                className="rounded-full p-1 hover:bg-[var(--color-surface)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold">Address Label</label>
                  <StatusSelect
                    value={label}
                    options={LABEL_OPTIONS}
                    ariaLabel="Address label"
                    onChange={setLabel}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Mobile Phone (10 digits)</label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2 font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold">Recipient Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aarav Sharma"
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold">Address Line 1</label>
                  <input
                    required
                    value={line1}
                    onChange={(e) => setLine1(e.target.value)}
                    placeholder="Flat 402, Linking Road, Bandra West"
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold">Landmark / Area (Optional)</label>
                  <input
                    value={line2}
                    onChange={(e) => setLine2(e.target.value)}
                    placeholder="Near National College"
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">City</label>
                  <input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Mumbai"
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">PIN Code</label>
                  <input
                    required
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="400050"
                    className="w-full rounded-md border border-[var(--color-border)] px-3 py-2 font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold">State</label>
                  <AsyncSelect
                    pageSize={15}
                    value={{ _id: stateName, id: stateName, name: stateName, label: stateName }}
                    loadOptions={async ({ page, limit, search }) => {
                      const q = (search ?? '').toLowerCase();
                      const filtered = STATE_OPTIONS.filter((s) =>
                        s.name?.toLowerCase().includes(q),
                      );
                      const from = (page - 1) * limit;
                      return {
                        data: filtered.slice(from, from + limit),
                        meta: {
                          pagination: {
                            page,
                            limit,
                            total: filtered.length,
                            totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
                          },
                        },
                      };
                    }}
                    onChange={(opt) => {
                      if (opt && !Array.isArray(opt) && opt.name) {
                        setStateName(String(opt.name));
                      }
                    }}
                  />
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 pt-1 font-semibold">
                <input
                  type="checkbox"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                />
                Set as default delivery address
              </label>

              {error && (
                <p className="rounded bg-red-50 px-3 py-2 font-medium text-[var(--color-primary)]">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-outline px-4 py-2 text-xs"
                >
                  Cancel
                </button>
                <button type="submit" disabled={busy} className="btn-primary px-6 py-2 text-xs">
                  {busy ? 'Saving...' : 'Save Address'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
