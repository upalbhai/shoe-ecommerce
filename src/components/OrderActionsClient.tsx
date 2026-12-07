import { useState, type SyntheticEvent } from 'react';
import { Ban, FileText, RotateCcw, X } from 'lucide-react';
import { CANCELLABLE_STATUSES } from '../lib/orders';

interface OrderActionsClientProps {
  orderId: string;
  orderRef: string;
  initialStatus: string;
  initialReturnStatus?: string | null;
}

const RETURN_REASONS = [
  'Wrong size — need a size exchange',
  'Pair did not fit as expected',
  'Colorway or material mismatch',
  'Damaged box or studio defect',
];

export default function OrderActionsClient({
  orderId,
  orderRef,
  initialStatus,
  initialReturnStatus = null,
}: OrderActionsClientProps) {
  const [status, setStatus] = useState(initialStatus);
  const [returnStatus, setReturnStatus] = useState(initialReturnStatus);
  const [modalKind, setModalKind] = useState<'cancel' | 'return' | null>(null);
  const [resolution, setResolution] = useState<'refund' | 'exchange'>('refund');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  const canCancel = CANCELLABLE_STATUSES.has(status);
  const canRequestReturn = status === 'delivered' && !returnStatus;

  async function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!modalKind) return;
    setBusy(true);
    setMessage(null);

    try {
      const endpoint =
        modalKind === 'cancel'
          ? `/api/orders/${orderId}/cancel`
          : `/api/orders/${orderId}/return`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: reason.trim() || (modalKind === 'cancel' ? 'Cancelled by customer' : ''),
          ...(modalKind === 'return' ? { resolution } : {}),
          orderRef,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Action failed');

      if (modalKind === 'cancel') {
        setStatus(json.status || 'cancelled');
        setMessage({
          text:
            json.status === 'refunded'
              ? `Order cancelled & Razorpay refund initiated (${json.refundId ?? 'processed'}).`
              : json.refundNote || 'Order cancelled and inventory restored.',
          tone: 'ok',
        });
      } else {
        setReturnStatus('requested');
        setMessage({
          text: 'Return request submitted. Our studio team will approve pickup shortly.',
          tone: 'ok',
        });
      }
      setModalKind(null);
      setReason('');
      setTimeout(() => window.location.reload(), 650);
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : 'Unable to complete request.',
        tone: 'err',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {message && (
        <div
          className={`rounded-lg px-4 py-2.5 text-xs font-medium ${
            message.tone === 'ok'
              ? 'bg-emerald-50 text-emerald-800'
              : 'bg-red-50 text-[var(--color-primary)]'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <a
          href={`/orders/${orderId}/invoice`}
          target="_blank"
          rel="noreferrer"
          className="btn-dark text-xs"
        >
          <FileText className="h-3.5 w-3.5" />
          Download GST Invoice
        </a>

        {canCancel && (
          <button
            type="button"
            onClick={() => {
              setReason('');
              setModalKind('cancel');
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-[var(--color-primary)] hover:bg-red-100"
          >
            <Ban className="h-3.5 w-3.5" />
            Cancel Order
          </button>
        )}

        {canRequestReturn && (
          <button
            type="button"
            onClick={() => {
              setReason('');
              setResolution('refund');
              setModalKind('return');
            }}
            className="btn-outline text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Return / Exchange
          </button>
        )}
      </div>

      {modalKind && (
        <div className="vectr-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="vectr-scale-in w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 className="font-display text-2xl font-black text-[var(--color-ink-strong)]">
                {modalKind === 'cancel' ? 'Cancel Order?' : 'Return or Exchange'}
              </h3>
              <button
                type="button"
                onClick={() => setModalKind(null)}
                aria-label="Close modal"
                className="rounded-full p-1 hover:bg-[var(--color-surface)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
              <p className="text-[var(--color-muted)]">
                {modalKind === 'cancel'
                  ? 'Cancelling before shipment restores reserved inventory and automatically initiates a refund on prepaid Razorpay orders.'
                  : 'Unworn pairs with original box & tags qualify within 14 days of delivery.'}
              </p>

              {modalKind === 'return' && (
                <>
                  <div className="space-y-1.5">
                    <label className="block font-semibold text-[var(--color-ink-strong)]">
                      Preferred Resolution
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setResolution('refund')}
                        className={`rounded-xl border px-3 py-2.5 text-left transition ${
                          resolution === 'refund'
                            ? 'border-[var(--color-ink-strong)] bg-[var(--color-ink-strong)] text-white'
                            : 'border-[var(--color-border)] bg-white text-[var(--color-ink)]'
                        }`}
                      >
                        <p className="font-bold">Refund to Source</p>
                        <p className="text-[10px] opacity-80">5–7 business days after QC</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setResolution('exchange')}
                        className={`rounded-xl border px-3 py-2.5 text-left transition ${
                          resolution === 'exchange'
                            ? 'border-[var(--color-ink-strong)] bg-[var(--color-ink-strong)] text-white'
                            : 'border-[var(--color-border)] bg-white text-[var(--color-ink)]'
                        }`}
                      >
                        <p className="font-bold">Size Exchange</p>
                        <p className="text-[10px] opacity-80">Swap to another UK size</p>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block font-semibold text-[var(--color-ink-strong)]">
                      Quick Reasons
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {RETURN_REASONS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setReason(preset)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                            reason === preset
                              ? 'border-[var(--color-primary)] bg-red-50 font-semibold text-[var(--color-primary)]'
                              : 'border-[var(--color-border)] text-[var(--color-muted)] hover:border-[var(--color-ink-strong)]'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block font-semibold text-[var(--color-ink-strong)]">
                  {modalKind === 'cancel' ? 'Reason (Optional)' : 'Details / Exchange Size Note *'}
                </label>
                <textarea
                  rows={3}
                  required={modalKind === 'return'}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={
                    modalKind === 'cancel'
                      ? 'Ordered wrong size / changing colorway...'
                      : 'Need UK 9 instead of UK 8 / box damaged...'
                  }
                  className="w-full rounded-lg border border-[var(--color-border)] p-3 outline-none focus:border-[var(--color-ink-strong)]"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalKind(null)}
                  className="btn-outline px-4 py-2 text-xs"
                >
                  Keep Order
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="btn-primary px-5 py-2 text-xs disabled:opacity-60"
                >
                  {busy
                    ? 'Submitting...'
                    : modalKind === 'cancel'
                      ? 'Confirm & Refund'
                      : 'Submit Return Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
