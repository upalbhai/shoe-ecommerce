import { useEffect, useState, type SyntheticEvent } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { DataTable, type ColumnDef } from './ui/DataTable';

interface FaqRow {
  id: string;
  question: string;
  answer: string;
  sort_order: number;
  active: boolean;
}

export default function AdminFaqsTab() {
  const [faqs, setFaqs] = useState<FaqRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [sortOrder, setSortOrder] = useState('1');

  async function loadFaqs() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/faqs');
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json.items)) setFaqs(json.items);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadFaqs();
  }, []);

  function openCreate() {
    setEditingId(null);
    setQuestion('');
    setAnswer('');
    setSortOrder(String(faqs.length + 1));
    setModalOpen(true);
  }

  function openEdit(f: FaqRow) {
    setEditingId(f.id);
    setQuestion(f.question);
    setAnswer(f.answer);
    setSortOrder(String(f.sort_order ?? 0));
    setModalOpen(true);
  }

  async function handleSave(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const res = await fetch('/api/admin/faqs', {
      method: editingId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(editingId ? { id: editingId } : {}),
        question: question.trim(),
        answer: answer.trim(),
        sort_order: Number(sortOrder) || 0,
      }),
    });
    if (res.ok) {
      setModalOpen(false);
      setEditingId(null);
      setQuestion('');
      setAnswer('');
      await loadFaqs();
    }
  }

  async function toggleActive(f: FaqRow) {
    setFaqs((list) => list.map((x) => (x.id === f.id ? { ...x, active: !x.active } : x)));
    await fetch('/api/admin/faqs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: f.id, active: !f.active }),
    });
  }

  async function handleDelete(id: string) {
    setFaqs((list) => list.filter((x) => x.id !== id));
    await fetch('/api/admin/faqs', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
  }

  const columns: ColumnDef<FaqRow>[] = [
    {
      id: 'question',
      header: 'Question & Answer',
      render: (f) => (
        <div className="max-w-lg">
          <p className="font-bold text-[var(--color-ink-strong)]">{f.question}</p>
          <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--color-muted)]">{f.answer}</p>
        </div>
      ),
    },
    { id: 'sort', header: 'Order', accessorKey: 'sort_order' },
    {
      id: 'active',
      header: 'Status',
      render: (f) => (
        <button
          type="button"
          onClick={() => void toggleActive(f)}
          className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
            f.active ? 'bg-emerald-50 text-emerald-700' : 'bg-neutral-100 text-neutral-600'
          }`}
        >
          {f.active ? 'Active' : 'Hidden'}
        </button>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (f) => (
        <div className="flex justify-end gap-1.5">
          <button
            type="button"
            onClick={() => openEdit(f)}
            aria-label="Edit FAQ"
            className="rounded-md border border-[var(--color-border)] p-1.5 text-[var(--color-ink)] hover:border-[var(--color-ink-strong)]"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void handleDelete(f.id)}
            aria-label="Delete FAQ"
            className="rounded-md border border-[var(--color-border)] p-1.5 text-[var(--color-muted)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        data={faqs}
        keyExtractor={(f) => f.id}
        isLoading={loading}
        emptyMessage="No FAQs found."
        headerActions={
          <button type="button" onClick={openCreate} className="btn-primary px-4 py-2 text-xs">
            <Plus className="h-3.5 w-3.5" />
            Add FAQ
          </button>
        }
      />

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="font-display text-2xl font-black text-[var(--color-ink-strong)]">
                {editingId ? 'Edit FAQ' : 'Add FAQ'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-full p-1">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-3 text-xs">
              <input
                required
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Question"
                className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
              />
              <textarea
                rows={4}
                required
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Answer"
                className="w-full rounded-md border border-[var(--color-border)] p-3"
              />
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                placeholder="Sort order (e.g. 1)"
                className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-outline px-4 py-2">
                  Cancel
                </button>
                <button type="submit" className="btn-primary px-5 py-2">
                  {editingId ? 'Update FAQ' : 'Save FAQ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
