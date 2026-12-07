export const ORDER_STATUSES = [
  'created',
  'paid',
  'processing',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'returned',
  'refunded',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_SET = new Set<string>(ORDER_STATUSES);

export const CANCELLABLE_STATUSES = new Set<string>(['created', 'paid', 'processing', 'packed']);

export const TRACKING_MILESTONES: { status: OrderStatus; label: string; description: string }[] = [
  { status: 'created', label: 'Placed', description: 'Order registered' },
  { status: 'paid', label: 'Confirmed', description: 'Payment / COD verified' },
  { status: 'processing', label: 'Studio Build', description: 'Custom tinting queued' },
  { status: 'packed', label: 'Packed', description: 'QC passed & boxed' },
  { status: 'shipped', label: 'Shipped', description: 'Handed to courier' },
  { status: 'out_for_delivery', label: 'Out for Delivery', description: 'Arriving today' },
  { status: 'delivered', label: 'Delivered', description: 'Signed & delivered' },
];

export interface AddressSnapshot {
  label?: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
}

export interface AddressRecord {
  id: string;
  user_id?: string;
  label: string;
  full_name: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
  is_default: boolean;
  created_at?: string;
}

export interface StatusHistoryEntry {
  status: string;
  at: string;
  note?: string;
}

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu & Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

export function isValidIndianPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length === 10 || (digits.length === 12 && digits.startsWith('91'));
}

export function normalizeIndianPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
}

export function isValidIndianPincode(pincode: string): boolean {
  return /^[1-9][0-9]{5}$/.test(pincode.trim());
}

export function generateInvoiceNumber(): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `VCT-${ymd}-${rand}`;
}

export function appendOrderHistory(
  existing: unknown,
  status: string,
  note?: string,
): StatusHistoryEntry[] {
  const arr: StatusHistoryEntry[] = Array.isArray(existing)
    ? existing.filter(
        (e): e is StatusHistoryEntry =>
          Boolean(e && typeof e === 'object' && 'status' in e && 'at' in e),
      )
    : [];
  return [...arr, { status, at: new Date().toISOString(), ...(note ? { note } : {}) }];
}

export function formatOrderStatusLabel(status: string): string {
  return status.replace(/_/g, ' ');
}

export function getTrackingStepIndex(status: string): number {
  if (status === 'paid' || status === 'created') {
    const idx = TRACKING_MILESTONES.findIndex((m) => m.status === status);
    return idx >= 0 ? idx : 0;
  }
  const idx = TRACKING_MILESTONES.findIndex((m) => m.status === status);
  return idx >= 0 ? idx : 0;
}
