import {
  DATE_PATTERN,
  MAX_AMOUNT_PAISE,
  MAX_NOTE_LENGTH,
  MAX_TITLE_LENGTH,
  type ExpenseCategory,
  type HistoryFilters,
  type SimplifiedTransfer,
  type SplitPart,
  type TransactionRecord,
  type TransactionType,
} from './types';
import { formatPaise } from './money';

/**
 * Derives every member's net balance (in integer paise) solely from the transaction list.
 * Positive = member is owed money; Negative = member owes money.
 *
 * For an expense: payer is credited +amountPaise, each split participant is debited -split.paise.
 * For a settlement ("Priya paid Arjun ₹200"): payer is credited +20000, receiver (single split) is debited -20000.
 * Zero-sum invariant: sum of all returned balances === 0 when every transaction's splits sum to amountPaise.
 */
export function computeNetBalances(
  memberUids: string[],
  transactions: Pick<TransactionRecord, 'amountPaise' | 'payerUid' | 'splits'>[]
): Record<string, number> {
  const balances: Record<string, number> = {};
  for (const uid of memberUids) {
    balances[uid] = 0;
  }

  for (const tx of transactions) {
    balances[tx.payerUid] = (balances[tx.payerUid] ?? 0) + tx.amountPaise;
    for (const split of tx.splits) {
      balances[split.uid] = (balances[split.uid] ?? 0) - split.paise;
    }
  }

  return balances;
}

/**
 * Computes the smallest practical set of settlement transfers so that every balance returns to 0.
 * If A owes B ₹500 and B owes C ₹500, returns a single transfer: A -> C ₹500.
 */
export function simplifyDebts(netBalances: Record<string, number>): SimplifiedTransfer[] {
  const debtors: { uid: string; amount: number }[] = [];
  const creditors: { uid: string; amount: number }[] = [];

  for (const [uid, balance] of Object.entries(netBalances)) {
    const safe = Math.trunc(balance);
    if (safe < 0) {
      debtors.push({ uid, amount: -safe });
    } else if (safe > 0) {
      creditors.push({ uid, amount: safe });
    }
  }

  // Largest amounts first with deterministic UID tie-break.
  debtors.sort((a, b) => (b.amount !== a.amount ? b.amount - a.amount : a.uid.localeCompare(b.uid)));
  creditors.sort((a, b) => (b.amount !== a.amount ? b.amount - a.amount : a.uid.localeCompare(b.uid)));

  const transfers: SimplifiedTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const settle = Math.min(debtor.amount, creditor.amount);

    if (settle > 0) {
      transfers.push({
        fromUid: debtor.uid,
        toUid: creditor.uid,
        amountPaise: settle,
      });
      debtor.amount -= settle;
      creditor.amount -= settle;
    }

    if (debtor.amount === 0) i++;
    if (creditor.amount === 0) j++;
  }

  return transfers;
}

/**
 * Computes total group spending per category using EXPENSE transactions only.
 * Settlements are intentionally excluded so paying back a roommate never double-counts spend.
 */
export function computeCategoryTotals(
  transactions: Pick<TransactionRecord, 'type' | 'category' | 'amountPaise'>[]
): Record<ExpenseCategory, number> {
  const totals: Record<ExpenseCategory, number> = {
    food: 0,
    rent: 0,
    travel: 0,
    utilities: 0,
    other: 0,
  };

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    totals[tx.category] = (totals[tx.category] ?? 0) + tx.amountPaise;
  }

  return totals;
}

export function computeTotalGroupSpend(
  transactions: Pick<TransactionRecord, 'type' | 'amountPaise'>[]
): number {
  let sum = 0;
  for (const tx of transactions) {
    if (tx.type === 'expense') {
      sum += tx.amountPaise;
    }
  }
  return sum;
}

/**
 * Filters activity history by person (payer or split participant), category, type, date range, and text query.
 * Sorted newest date first, then most recently created first.
 */
export function filterTransactions(
  transactions: TransactionRecord[],
  filters: HistoryFilters
): TransactionRecord[] {
  const q = filters.query.trim().toLowerCase();

  return [...transactions]
    .filter((tx) => {
      if (filters.type !== 'all' && tx.type !== filters.type) return false;
      if (filters.category !== 'all' && tx.category !== filters.category) return false;
      if (filters.personUid !== 'all') {
        const involvesPayer = tx.payerUid === filters.personUid;
        const involvesSplit = tx.splits.some((s) => s.uid === filters.personUid && s.paise > 0);
        if (!involvesPayer && !involvesSplit) return false;
      }
      if (filters.fromDate && tx.date < filters.fromDate) return false;
      if (filters.toDate && tx.date > filters.toDate) return false;
      if (q) {
        const haystack = `${tx.title} ${tx.note} ${tx.category} ${tx.type}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export interface TransactionValidationInput {
  type: TransactionType;
  title: string;
  amountPaise: number | null;
  date: string;
  category: ExpenseCategory;
  note: string;
  payerUid: string;
  splits: SplitPart[];
}

export function validateTransactionInput(
  input: TransactionValidationInput,
  memberUids: string[]
): string | null {
  const title = input.title.trim();
  if (!title) return 'Enter a short description.';
  if (title.length > MAX_TITLE_LENGTH) return `Description must be ${MAX_TITLE_LENGTH} characters or fewer.`;

  if (input.amountPaise === null || !Number.isInteger(input.amountPaise) || input.amountPaise <= 0) {
    return 'Enter a valid amount greater than ₹0.00.';
  }
  if (input.amountPaise > MAX_AMOUNT_PAISE) {
    return `Amount cannot exceed ${formatPaise(MAX_AMOUNT_PAISE)}.`;
  }

  if (!DATE_PATTERN.test(input.date)) {
    return 'Choose a valid date (YYYY-MM-DD).';
  }

  if (input.note.length > MAX_NOTE_LENGTH) {
    return `Note must be ${MAX_NOTE_LENGTH} characters or fewer.`;
  }

  const memberSet = new Set(memberUids);
  if (!memberSet.has(input.payerUid)) {
    return 'Selected payer is not a member of this group.';
  }

  if (input.splits.length === 0) {
    return 'Select at least one person to split with.';
  }

  let splitSum = 0;
  for (const split of input.splits) {
    if (!memberSet.has(split.uid)) {
      return 'Every split participant must belong to this group.';
    }
    if (!Number.isInteger(split.paise) || split.paise < 0) {
      return 'Split values must be non-negative integer paise.';
    }
    splitSum += split.paise;
  }

  if (splitSum !== input.amountPaise) {
    return `Split total (${formatPaise(splitSum)}) must equal ${formatPaise(input.amountPaise)}.`;
  }

  if (input.type === 'settlement') {
    if (input.splits.length !== 1) {
      return 'A settlement must have exactly one recipient.';
    }
    if (input.splits[0].uid === input.payerUid) {
      return 'Payer and recipient must be different members.';
    }
  }

  return null;
}

export function buildSettlementTransactionTitle(fromName: string, toName: string): string {
  return `${fromName} paid ${toName}`;
}
