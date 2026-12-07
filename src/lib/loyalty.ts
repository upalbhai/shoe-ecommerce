import { getAdminSupabase } from './supabase';

export function getMemberReferralCode(userId: string): string {
  return `VECTR-${userId.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

export function computePointsForAmountPaise(amountPaise: number): number {
  if (!Number.isFinite(amountPaise) || amountPaise <= 0) return 0;
  return Math.floor(amountPaise / 10_000); // 1 point per ₹100
}

export async function awardOrderLoyaltyPoints(params: {
  userId?: string | null;
  orderId: string;
  amountPaise: number;
}): Promise<void> {
  if (!params.userId) return;
  const pts = computePointsForAmountPaise(params.amountPaise);
  if (pts <= 0) return;

  try {
    const admin = getAdminSupabase();
    await admin.from('loyalty_ledger').insert({
      user_id: params.userId,
      order_id: params.orderId,
      points: pts,
      reason: 'Order purchase reward',
    });
  } catch {
    // Non-blocking if migration 011 pending
  }
}
