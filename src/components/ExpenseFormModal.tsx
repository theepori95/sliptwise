import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  formatPaise,
  paiseToInputString,
  parseNonNegativeRupeesToPaise,
  parsePercentToBps,
  parseRupeesToPaise,
  splitEqualPaise,
  splitExactPaise,
  splitPercentPaise,
  splitSharesPaise,
  todayIsoDate,
} from '../domain/money';
import { validateTransactionInput } from '../domain/balanceMath';
import {
  EXPENSE_CATEGORIES,
  MAX_NOTE_LENGTH,
  MAX_TITLE_LENGTH,
  SPLIT_MODES,
  type ExpenseCategory,
  type GroupMember,
  type SplitMode,
  type TransactionRecord,
} from '../domain/types';
import type { SaveTransactionInput } from '../data/groupRepository';
import { Modal } from './Modal';

export type ExpenseModalMode = 'create' | 'edit' | 'duplicate';

interface ExpenseFormModalProps {
  open: boolean;
  mode: ExpenseModalMode;
  members: GroupMember[];
  currentUid: string;
  initialTx?: TransactionRecord | null;
  onClose: () => void;
  onSave: (input: SaveTransactionInput, editingTxId?: string) => Promise<void>;
}

export function ExpenseFormModal({
  open,
  mode,
  members,
  currentUid,
  initialTx,
  onClose,
  onSave,
}: ExpenseFormModalProps) {
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [payerUid, setPayerUid] = useState(currentUid);
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [date, setDate] = useState(todayIsoDate());
  const [note, setNote] = useState('');
  const [splitMode, setSplitMode] = useState<SplitMode>('equal');

  const [included, setIncluded] = useState<Record<string, boolean>>({});
  const [exactInputs, setExactInputs] = useState<Record<string, string>>({});
  const [percentInputs, setPercentInputs] = useState<Record<string, string>>({});
  const [shareInputs, setShareInputs] = useState<Record<string, string>>({});

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [attemptedSave, setAttemptedSave] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSubmitError(null);
    setAttemptedSave(false);

    const memberIds = members.map((m) => m.uid);
    const defaultIncluded: Record<string, boolean> = {};
    const defaultExact: Record<string, string> = {};
    const defaultPercent: Record<string, string> = {};
    const defaultShares: Record<string, string> = {};

    const evenPct = memberIds.length > 0 ? Math.floor(10000 / memberIds.length) : 0;
    const remPct = memberIds.length > 0 ? 10000 - evenPct * memberIds.length : 0;

    memberIds.forEach((uid, i) => {
      defaultIncluded[uid] = true;
      defaultExact[uid] = '';
      defaultPercent[uid] = ((evenPct + (i === 0 ? remPct : 0)) / 100).toFixed(2);
      defaultShares[uid] = '1';
    });

    if (initialTx && (mode === 'edit' || mode === 'duplicate')) {
      setTitle(mode === 'duplicate' ? initialTx.title : initialTx.title);
      setAmountInput(paiseToInputString(initialTx.amountPaise));
      setPayerUid(memberIds.includes(initialTx.payerUid) ? initialTx.payerUid : memberIds[0] ?? currentUid);
      setCategory(initialTx.category);
      setDate(mode === 'duplicate' ? todayIsoDate() : initialTx.date);
      setNote(initialTx.note);

      const splitMap = new Map(initialTx.splits.map((s) => [s.uid, s.paise]));
      const inc: Record<string, boolean> = {};
      const exact: Record<string, string> = {};
      memberIds.forEach((uid) => {
        const val = splitMap.get(uid) ?? 0;
        inc[uid] = val > 0;
        exact[uid] = val > 0 ? paiseToInputString(val) : '0.00';
      });
      setIncluded(inc);
      setExactInputs(exact);
      setPercentInputs(defaultPercent);
      setShareInputs(defaultShares);

      // Detect if equal split matches cleanly
      const activeIds = memberIds.filter((uid) => (splitMap.get(uid) ?? 0) > 0);
      const eq = splitEqualPaise(initialTx.amountPaise, activeIds, initialTx.payerUid);
      const isEqualMatch =
        eq.ok &&
        eq.splits.length === initialTx.splits.length &&
        eq.splits.every((s) => splitMap.get(s.uid) === s.paise);
      setSplitMode(isEqualMatch ? 'equal' : 'exact');
    } else {
      setTitle('');
      setAmountInput('');
      setPayerUid(memberIds.includes(currentUid) ? currentUid : memberIds[0] ?? '');
      setCategory('food');
      setDate(todayIsoDate());
      setNote('');
      setSplitMode('equal');
      setIncluded(defaultIncluded);
      setExactInputs(defaultExact);
      setPercentInputs(defaultPercent);
      setShareInputs(defaultShares);
    }
  }, [open, mode, initialTx, members, currentUid]);

  const amountPaise = useMemo(() => parseRupeesToPaise(amountInput), [amountInput]);
  const memberUids = useMemo(() => members.map((m) => m.uid), [members]);

  const splitComputation = useMemo(() => {
    const amt = amountPaise ?? 0;
    if (amt <= 0) {
      return { ok: false, splits: [], error: amountInput.trim() ? 'Enter a valid positive amount (max 2 decimals).' : undefined };
    }

    if (splitMode === 'equal') {
      const selected = memberUids.filter((uid) => included[uid]);
      return splitEqualPaise(amt, selected, payerUid);
    }

    if (splitMode === 'exact') {
      const entries = memberUids.map((uid) => ({
        uid,
        paise: parseNonNegativeRupeesToPaise(exactInputs[uid] ?? '0'),
      }));
      return splitExactPaise(amt, entries);
    }

    if (splitMode === 'percent') {
      const entries = memberUids.map((uid) => ({
        uid,
        bps: parsePercentToBps(percentInputs[uid] ?? '0'),
      }));
      return splitPercentPaise(amt, entries, payerUid);
    }

    // shares
    const entries = memberUids.map((uid) => {
      const raw = (shareInputs[uid] ?? '').trim();
      if (raw === '') return { uid, shares: 0 };
      if (!/^\d+$/.test(raw)) return { uid, shares: null };
      return { uid, shares: Number.parseInt(raw, 10) };
    });
    return splitSharesPaise(amt, entries, payerUid);
  }, [amountPaise, amountInput, splitMode, memberUids, included, exactInputs, percentInputs, shareInputs, payerUid]);

  const previewMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of splitComputation.splits) {
      map[s.uid] = s.paise;
    }
    return map;
  }, [splitComputation.splits]);

  const validationError = useMemo(() => {
    if (!title.trim() && !attemptedSave) return null;
    if (!splitComputation.ok && splitComputation.error) return splitComputation.error;
    return validateTransactionInput(
      {
        type: 'expense',
        title,
        amountPaise,
        date,
        category,
        note,
        payerUid,
        splits: splitComputation.splits,
      },
      memberUids
    );
  }, [title, attemptedSave, splitComputation, amountPaise, date, category, note, payerUid, memberUids]);

  const canSubmit =
    Boolean(title.trim()) &&
    amountPaise !== null &&
    splitComputation.ok &&
    validateTransactionInput(
      {
        type: 'expense',
        title,
        amountPaise,
        date,
        category,
        note,
        payerUid,
        splits: splitComputation.splits,
      },
      memberUids
    ) === null;

  const handleToggleMember = (uid: string) => {
    setIncluded((prev) => ({ ...prev, [uid]: !prev[uid] }));
  };

  const handleFillEqualIntoExact = () => {
    if (!amountPaise) return;
    const eq = splitEqualPaise(amountPaise, memberUids, payerUid);
    if (!eq.ok) return;
    const next: Record<string, string> = {};
    for (const s of eq.splits) {
      next[s.uid] = paiseToInputString(s.paise);
    }
    setExactInputs(next);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAttemptedSave(true);
    setSubmitError(null);

    if (!splitComputation.ok || amountPaise === null) {
      setSubmitError(splitComputation.error ?? 'Fix the split values before saving.');
      return;
    }

    const err = validateTransactionInput(
      {
        type: 'expense',
        title,
        amountPaise,
        date,
        category,
        note,
        payerUid,
        splits: splitComputation.splits,
      },
      memberUids
    );
    if (err) {
      setSubmitError(err);
      return;
    }

    setSubmitting(true);
    try {
      await onSave(
        {
          type: 'expense',
          title: title.trim(),
          amountPaise,
          date,
          category,
          note: note.trim(),
          payerUid,
          splits: splitComputation.splits,
        },
        mode === 'edit' ? initialTx?.id : undefined
      );
      onClose();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Could not save expense.');
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitle =
    mode === 'edit' ? 'Edit expense' : mode === 'duplicate' ? 'Duplicate expense' : 'Add expense';
  const modalSubtitle =
    mode === 'duplicate'
      ? 'Saving a fresh copy dated today. Original entry remains untouched.'
      : 'Amounts are calculated strictly in integer paise (₹10.50 = 1050).';

  return (
    <Modal open={open} title={modalTitle} subtitle={modalSubtitle} onClose={onClose} maxWidthClass="max-w-xl">
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {/* Title & Amount */}
        <div className="grid sm:grid-cols-12 gap-4">
          <div className="sm:col-span-7 space-y-1.5">
            <label htmlFor="exp-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Description
            </label>
            <input
              id="exp-title"
              type="text"
              maxLength={MAX_TITLE_LENGTH}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Monthly Wi-Fi, Groceries"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35 focus:border-[#324EEF]"
            />
          </div>

          <div className="sm:col-span-5 space-y-1.5">
            <label htmlFor="exp-amount" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Amount (INR ₹)
            </label>
            <input
              id="exp-amount"
              type="text"
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35 focus:border-[#324EEF]"
            />
          </div>
        </div>

        {/* Payer, Category, Date */}
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="exp-payer" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Paid by
            </label>
            <select
              id="exp-payer"
              value={payerUid}
              onChange={(e) => setPayerUid(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35 focus:border-[#324EEF]"
            >
              {members.map((m) => (
                <option key={m.uid} value={m.uid}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="exp-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Category
            </label>
            <select
              id="exp-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35 focus:border-[#324EEF]"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="exp-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Date
            </label>
            <input
              id="exp-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35 focus:border-[#324EEF]"
            />
          </div>
        </div>

        {/* Split Mode Selector */}
        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Split method
            </span>
            {splitMode === 'exact' && amountPaise !== null && (
              <button
                type="button"
                onClick={handleFillEqualIntoExact}
                className="text-xs font-medium text-[#324EEF] dark:text-[#38BDF8] hover:underline"
              >
                Auto-fill equal amounts
              </button>
            )}
          </div>

          <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg" role="tablist" aria-label="Split mode">
            {SPLIT_MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                role="tab"
                aria-selected={splitMode === m.value}
                onClick={() => {
                  setSplitMode(m.value);
                  setSubmitError(null);
                }}
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  splitMode === m.value
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            {SPLIT_MODES.find((m) => m.value === splitMode)?.hint}
          </p>

          {/* Per-Member Split Inputs */}
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            {members.map((member) => {
              const previewPaise = previewMap[member.uid] ?? 0;
              const isPayer = member.uid === payerUid;
              return (
                <div
                  key={member.uid}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white dark:bg-slate-900/50"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {splitMode === 'equal' && (
                      <input
                        id={`split-inc-${member.uid}`}
                        type="checkbox"
                        checked={Boolean(included[member.uid])}
                        onChange={() => handleToggleMember(member.uid)}
                        className="w-4 h-4 rounded border-slate-300 text-[#324EEF] focus:ring-[#324EEF]"
                      />
                    )}
                    <label
                      htmlFor={
                        splitMode === 'equal'
                          ? `split-inc-${member.uid}`
                          : `split-val-${member.uid}`
                      }
                      className="text-sm text-slate-800 dark:text-slate-200 truncate cursor-pointer"
                    >
                      {member.name}
                      {isPayer && (
                        <span className="ml-1.5 text-xs text-slate-400">· payer</span>
                      )}
                    </label>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {splitMode === 'exact' && (
                      <div className="relative w-28">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">₹</span>
                        <input
                          id={`split-val-${member.uid}`}
                          type="text"
                          inputMode="decimal"
                          aria-label={`${member.name} exact amount`}
                          value={exactInputs[member.uid] ?? ''}
                          onChange={(e) =>
                            setExactInputs((prev) => ({ ...prev, [member.uid]: e.target.value }))
                          }
                          placeholder="0.00"
                          className="w-full pl-6 pr-2 py-1 text-right text-xs font-mono tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35"
                        />
                      </div>
                    )}

                    {splitMode === 'percent' && (
                      <div className="flex items-center gap-2">
                        <div className="relative w-20">
                          <input
                            id={`split-val-${member.uid}`}
                            type="text"
                            inputMode="decimal"
                            aria-label={`${member.name} percentage`}
                            value={percentInputs[member.uid] ?? ''}
                            onChange={(e) =>
                              setPercentInputs((prev) => ({ ...prev, [member.uid]: e.target.value }))
                            }
                            placeholder="0"
                            className="w-full pl-2 pr-6 py-1 text-right text-xs font-mono tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35"
                          />
                          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400">%</span>
                        </div>
                        <span className="w-20 text-right text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {formatPaise(previewPaise)}
                        </span>
                      </div>
                    )}

                    {splitMode === 'shares' && (
                      <div className="flex items-center gap-2">
                        <input
                          id={`split-val-${member.uid}`}
                          type="text"
                          inputMode="numeric"
                          aria-label={`${member.name} shares`}
                          value={shareInputs[member.uid] ?? '0'}
                          onChange={(e) =>
                            setShareInputs((prev) => ({ ...prev, [member.uid]: e.target.value }))
                          }
                          className="w-14 px-2 py-1 text-right text-xs font-mono tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35"
                        />
                        <span className="w-20 text-right text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {formatPaise(previewPaise)}
                        </span>
                      </div>
                    )}

                    {splitMode === 'equal' && (
                      <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 min-w-[4.5rem] text-right">
                        {formatPaise(previewPaise)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Optional Note */}
        <div className="space-y-1.5">
          <label htmlFor="exp-note" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Note <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <input
            id="exp-note"
            type="text"
            maxLength={MAX_NOTE_LENGTH}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Receipt ref, UPI note, or split reason"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35 focus:border-[#324EEF]"
          />
        </div>

        {/* Validation Feedback */}
        {(submitError || validationError) && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 leading-relaxed"
          >
            {submitError || validationError}
          </div>
        )}

        {/* Exact balance summary strip */}
        {amountPaise !== null && splitComputation.ok && (
          <div className="flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 rounded-lg px-3.5 py-2">
            <span>Balanced exactly in paise</span>
            <span className="font-mono tabular-nums font-medium">
              {formatPaise(amountPaise)} ({amountPaise} p)
            </span>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            aria-disabled={!canSubmit || submitting}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              canSubmit && !submitting
                ? 'bg-[#324EEF] text-white hover:bg-[#243CD4]'
                : 'bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-500 cursor-not-allowed'
            }`}
          >
            {submitting
              ? 'Saving...'
              : mode === 'edit'
                ? 'Save changes'
                : mode === 'duplicate'
                  ? 'Save copy'
                  : 'Save expense'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
