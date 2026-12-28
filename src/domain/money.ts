import { MAX_AMOUNT_PAISE, type SplitPart } from './types';

export interface SplitResult {
  ok: boolean;
  splits: SplitPart[];
  error?: string;
}

/**
 * Formats an integer paise value as INR using Indian digit grouping (₹1,23,456.78).
 * Never performs floating-point arithmetic.
 */
export function formatPaise(paise: number, showDecimals = true): string {
  const safe = Math.trunc(paise);
  const negative = safe < 0;
  const abs = Math.abs(safe);
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;

  const groupedRupees = formatIndianInteger(rupees);
  const prefix = negative ? '-₹' : '₹';

  if (!showDecimals && rem === 0) {
    return `${prefix}${groupedRupees}`;
  }
  return `${prefix}${groupedRupees}.${String(rem).padStart(2, '0')}`;
}

export function formatSignedPaise(paise: number): string {
  const safe = Math.trunc(paise);
  if (safe === 0) return '₹0.00';
  return safe > 0 ? `+${formatPaise(safe)}` : formatPaise(safe);
}

function formatIndianInteger(value: number): string {
  const s = String(Math.abs(Math.trunc(value)));
  if (s.length <= 3) return s;
  const lastThree = s.slice(-3);
  const rest = s.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${groupedRest},${lastThree}`;
}

/**
 * Parses a decimal rupee input string (e.g. "10.50", "1,200", "250.5") strictly
 * into integer paise without floating-point rounding drift.
 * Returns null when invalid or out of allowed bounds.
 */
export function parseRupeesToPaise(raw: string): number | null {
  const cleaned = raw.replace(/[₹,\s]/g, '').trim();
  if (!cleaned) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;

  const [wholePart, fracPart = ''] = cleaned.split('.');
  const rupees = Number.parseInt(wholePart, 10);
  const paise = Number.parseInt(fracPart.padEnd(2, '0'), 10);
  if (!Number.isSafeInteger(rupees) || !Number.isSafeInteger(paise)) return null;

  const total = rupees * 100 + paise;
  if (!Number.isSafeInteger(total) || total <= 0 || total > MAX_AMOUNT_PAISE) return null;
  return total;
}

/**
 * Parses a non-negative rupee string ("0", "0.00", "45.5") into integer paise.
 */
export function parseNonNegativeRupeesToPaise(raw: string): number | null {
  const cleaned = raw.replace(/[₹,\s]/g, '').trim();
  if (!cleaned) return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;

  const [wholePart, fracPart = ''] = cleaned.split('.');
  const rupees = Number.parseInt(wholePart, 10);
  const paise = Number.parseInt(fracPart.padEnd(2, '0'), 10);
  const total = rupees * 100 + paise;
  if (!Number.isSafeInteger(total) || total < 0 || total > MAX_AMOUNT_PAISE) return null;
  return total;
}

/**
 * Parses a percentage string ("33.33", "50", "16.67") into integer basis points
 * (100.00% = 10000 bps) without floating-point drift.
 */
export function parsePercentToBps(raw: string): number | null {
  const cleaned = raw.replace(/[%\s]/g, '').trim();
  if (!cleaned) return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;

  const [wholePart, fracPart = ''] = cleaned.split('.');
  const whole = Number.parseInt(wholePart, 10);
  const frac = Number.parseInt(fracPart.padEnd(2, '0'), 10);
  const bps = whole * 100 + frac;
  if (!Number.isSafeInteger(bps) || bps < 0 || bps > 10000) return null;
  return bps;
}

export function paiseToInputString(paise: number): string {
  const abs = Math.abs(Math.trunc(paise));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${rupees}.${String(rem).padStart(2, '0')}`;
}

/**
 * Equal split using pure integer division.
 * Remainder paise ALWAYS go to the payer (or the first participant if the payer is not sharing).
 */
export function splitEqualPaise(
  amountPaise: number,
  participantUids: string[],
  payerUid: string
): SplitResult {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    return { ok: false, splits: [], error: 'Enter a valid amount greater than ₹0.00.' };
  }
  const unique = Array.from(new Set(participantUids));
  if (unique.length === 0) {
    return { ok: false, splits: [], error: 'Select at least one person to split with.' };
  }

  const base = Math.floor(amountPaise / unique.length);
  const remainder = amountPaise - base * unique.length;
  const remainderTarget = unique.includes(payerUid) ? payerUid : unique[0];

  const splits: SplitPart[] = unique.map((uid) => ({
    uid,
    paise: base + (uid === remainderTarget ? remainder : 0),
  }));

  return { ok: true, splits };
}

/**
 * Exact split: every value is an integer paise amount and sum must equal amountPaise.
 */
export function splitExactPaise(
  amountPaise: number,
  entries: { uid: string; paise: number | null }[]
): SplitResult {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    return { ok: false, splits: [], error: 'Enter a valid amount greater than ₹0.00.' };
  }
  if (entries.length === 0) {
    return { ok: false, splits: [], error: 'Select at least one person to split with.' };
  }

  const splits: SplitPart[] = [];
  let sum = 0;

  for (const entry of entries) {
    if (entry.paise === null || !Number.isInteger(entry.paise) || entry.paise < 0) {
      return { ok: false, splits: [], error: 'Exact amounts must be valid non-negative rupee values.' };
    }
    sum += entry.paise;
    if (entry.paise > 0) {
      splits.push({ uid: entry.uid, paise: entry.paise });
    }
  }

  if (sum !== amountPaise) {
    const diff = amountPaise - sum;
    const label = diff > 0 ? `${formatPaise(diff)} remaining to assign` : `${formatPaise(Math.abs(diff))} over the total`;
    return {
      ok: false,
      splits,
      error: `Split amounts must equal ${formatPaise(amountPaise)} (${label}).`,
    };
  }

  if (splits.length === 0) {
    return { ok: false, splits: [], error: 'At least one participant must owe more than ₹0.00.' };
  }

  return { ok: true, splits };
}

/**
 * Proportional integer allocation using exact integer division + largest-remainder
 * tie-breaking (deterministic: payer first, then input order).
 * Guarantees sum(allocations) === totalPaise with zero floating-point math.
 */
export function allocateByIntegerWeights(
  amountPaise: number,
  weights: { uid: string; weight: number }[],
  payerUid: string
): SplitPart[] {
  const totalWeight = weights.reduce((acc, w) => acc + w.weight, 0);
  if (totalWeight <= 0) return [];

  const amountBig = BigInt(amountPaise);
  const totalBig = BigInt(totalWeight);

  const items = weights.map((item, idx) => {
    const numerator = amountBig * BigInt(item.weight);
    const floorVal = Number(numerator / totalBig);
    const remainder = numerator % totalBig;
    return {
      uid: item.uid,
      idx,
      paise: floorVal,
      remainder,
      isPayer: item.uid === payerUid,
    };
  });

  let assigned = items.reduce((acc, item) => acc + item.paise, 0);
  let left = amountPaise - assigned;

  const order = [...items].sort((a, b) => {
    if (a.remainder !== b.remainder) {
      return a.remainder > b.remainder ? -1 : 1;
    }
    if (a.isPayer !== b.isPayer) {
      return a.isPayer ? -1 : 1;
    }
    return a.idx - b.idx;
  });

  for (let i = 0; i < left; i++) {
    order[i % order.length].paise += 1;
  }

  return items
    .filter((item) => item.paise > 0)
    .map((item) => ({ uid: item.uid, paise: item.paise }));
}

/**
 * Percent split using integer basis points (10000 bps = 100.00%).
 * Blocks save unless basis points total exactly 10000.
 */
export function splitPercentPaise(
  amountPaise: number,
  entries: { uid: string; bps: number | null }[],
  payerUid: string
): SplitResult {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    return { ok: false, splits: [], error: 'Enter a valid amount greater than ₹0.00.' };
  }
  if (entries.length === 0) {
    return { ok: false, splits: [], error: 'Select at least one person to split with.' };
  }

  let totalBps = 0;
  const weights: { uid: string; weight: number }[] = [];

  for (const entry of entries) {
    if (entry.bps === null || !Number.isInteger(entry.bps) || entry.bps < 0) {
      return { ok: false, splits: [], error: 'Percentages must be valid numbers between 0 and 100.' };
    }
    totalBps += entry.bps;
    weights.push({ uid: entry.uid, weight: entry.bps });
  }

  if (totalBps !== 10000) {
    const diffBps = 10000 - totalBps;
    const diffLabel = `${(Math.abs(diffBps) / 100).toFixed(2)}%`;
    return {
      ok: false,
      splits: [],
      error:
        diffBps > 0
          ? `Percentages must total 100% (${diffLabel} remaining).`
          : `Percentages must total 100% (${diffLabel} over).`,
    };
  }

  const splits = allocateByIntegerWeights(amountPaise, weights, payerUid);
  return { ok: true, splits };
}

/**
 * Shares split using non-negative integer share weights.
 */
export function splitSharesPaise(
  amountPaise: number,
  entries: { uid: string; shares: number | null }[],
  payerUid: string
): SplitResult {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    return { ok: false, splits: [], error: 'Enter a valid amount greater than ₹0.00.' };
  }
  if (entries.length === 0) {
    return { ok: false, splits: [], error: 'Select at least one person to split with.' };
  }

  const weights: { uid: string; weight: number }[] = [];
  let totalShares = 0;

  for (const entry of entries) {
    if (entry.shares === null || !Number.isInteger(entry.shares) || entry.shares < 0) {
      return { ok: false, splits: [], error: 'Shares must be non-negative whole numbers.' };
    }
    totalShares += entry.shares;
    weights.push({ uid: entry.uid, weight: entry.shares });
  }

  if (totalShares <= 0) {
    return { ok: false, splits: [], error: 'Total shares must be at least 1.' };
  }

  const splits = allocateByIntegerWeights(amountPaise, weights, payerUid);
  return { ok: true, splits };
}

export function generateInviteCode(length = 6): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d} ${months[m - 1] ?? ''} ${y}`;
}
