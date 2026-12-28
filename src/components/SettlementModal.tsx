import { useEffect, useState, type FormEvent } from 'react';
import { buildSettlementTransactionTitle, validateTransactionInput } from '../domain/balanceMath';
import { formatPaise, paiseToInputString, parseRupeesToPaise, todayIsoDate } from '../domain/money';
import type { GroupMember, SimplifiedTransfer } from '../domain/types';
import type { SaveTransactionInput } from '../data/groupRepository';
import { Modal } from './Modal';

interface SettlementModalProps {
  open: boolean;
  members: GroupMember[];
  currentUid: string;
  prefill?: SimplifiedTransfer | null;
  onClose: () => void;
  onSave: (input: SaveTransactionInput) => Promise<void>;
}

export function SettlementModal({
  open,
  members,
  currentUid,
  prefill,
  onClose,
  onSave,
}: SettlementModalProps) {
  const [fromUid, setFromUid] = useState('');
  const [toUid, setToUid] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [date, setDate] = useState(todayIsoDate());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setDate(todayIsoDate());
    setNote('');
    if (prefill) {
      setFromUid(prefill.fromUid);
      setToUid(prefill.toUid);
      setAmountInput(paiseToInputString(prefill.amountPaise));
    } else {
      const defaultFrom = members.find((m) => m.uid === currentUid)?.uid ?? members[0]?.uid ?? '';
      const defaultTo = members.find((m) => m.uid !== defaultFrom)?.uid ?? members[1]?.uid ?? '';
      setFromUid(defaultFrom);
      setToUid(defaultTo);
      setAmountInput('');
    }
  }, [open, prefill, members, currentUid]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const amountPaise = parseRupeesToPaise(amountInput);
    const fromName = members.find((m) => m.uid === fromUid)?.name ?? 'Member';
    const toName = members.find((m) => m.uid === toUid)?.name ?? 'Member';

    const input = {
      type: 'settlement' as const,
      title: buildSettlementTransactionTitle(fromName.split(' ')[0], toName.split(' ')[0]),
      amountPaise,
      date,
      category: 'other' as const,
      note: note.trim(),
      payerUid: fromUid,
      splits: amountPaise ? [{ uid: toUid, paise: amountPaise }] : [],
    };

    const validationErr = validateTransactionInput(
      input,
      members.map((m) => m.uid)
    );
    if (validationErr || amountPaise === null) {
      setError(validationErr ?? 'Enter a valid amount greater than ₹0.00.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave({ ...input, amountPaise });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record settlement.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Record settlement"
      subtitle="Full or partial payback recorded as a payer-to-recipient transaction."
      onClose={onClose}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="settle-from" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Who paid
            </label>
            <select
              id="settle-from"
              value={fromUid}
              onChange={(e) => setFromUid(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35"
            >
              {members.map((m) => (
                <option key={m.uid} value={m.uid}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="settle-to" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Who received
            </label>
            <select
              id="settle-to"
              value={toUid}
              onChange={(e) => setToUid(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35"
            >
              {members.map((m) => (
                <option key={m.uid} value={m.uid}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="settle-amount" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Amount (INR ₹)
            </label>
            <input
              id="settle-amount"
              type="text"
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="200.00"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="settle-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Date
            </label>
            <input
              id="settle-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35"
            />
          </div>
        </div>

        {prefill && (
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Suggested full amount: {formatPaise(prefill.amountPaise)}</span>
            <button
              type="button"
              onClick={() => setAmountInput(paiseToInputString(Math.floor(prefill.amountPaise / 2)))}
              className="text-[#324EEF] dark:text-[#38BDF8] font-medium hover:underline"
            >
              Use half
            </button>
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="settle-note" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Note <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <input
            id="settle-note"
            type="text"
            maxLength={400}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="UPI reference or cash handover"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35"
          />
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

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
            className="px-4 py-2 text-sm font-medium rounded-lg bg-[#324EEF] text-white hover:bg-[#243CD4] transition-colors disabled:opacity-50"
          >
            {submitting ? 'Recording...' : 'Record payment'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
