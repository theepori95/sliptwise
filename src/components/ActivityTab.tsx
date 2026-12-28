import { useMemo } from 'react';
import { Copy, Pencil, RotateCcw, Search, Trash2 } from 'lucide-react';
import { filterTransactions } from '../domain/balanceMath';
import { formatPaise, formatShortDate } from '../domain/money';
import {
  CATEGORY_LABELS,
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
  type GroupMember,
  type HistoryFilters,
  type TransactionRecord,
  type TransactionType,
} from '../domain/types';

interface ActivityTabProps {
  members: GroupMember[];
  transactions: TransactionRecord[];
  filters: HistoryFilters;
  onChangeFilters: (next: HistoryFilters) => void;
  onResetFilters: () => void;
  onEdit: (tx: TransactionRecord) => void;
  onDuplicate: (tx: TransactionRecord) => void;
  onDelete: (tx: TransactionRecord) => void;
}

export function ActivityTab({
  members,
  transactions,
  filters,
  onChangeFilters,
  onResetFilters,
  onEdit,
  onDuplicate,
  onDelete,
}: ActivityTabProps) {
  const memberName = (uid: string) =>
    members.find((m) => m.uid === uid)?.name ?? 'Former member';

  const filtered = useMemo(
    () => filterTransactions(transactions, filters),
    [transactions, filters]
  );

  const hasActiveFilter =
    filters.personUid !== 'all' ||
    filters.category !== 'all' ||
    filters.type !== 'all' ||
    filters.fromDate !== '' ||
    filters.toDate !== '' ||
    filters.query.trim() !== '';

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search */}
          <div className="lg:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search transactions"
              value={filters.query}
              onChange={(e) => onChangeFilters({ ...filters, query: e.target.value })}
              placeholder="Search title or note..."
              className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#06090F] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35"
            />
          </div>

          {/* Type */}
          <select
            aria-label="Filter by type"
            value={filters.type}
            onChange={(e) => onChangeFilters({ ...filters, type: e.target.value as TransactionType | 'all' })}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#06090F] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35"
          >
            <option value="all">All types</option>
            <option value="expense">Expenses only</option>
            <option value="settlement">Settlements only</option>
          </select>

          {/* Person */}
          <select
            aria-label="Filter by person"
            value={filters.personUid}
            onChange={(e) => onChangeFilters({ ...filters, personUid: e.target.value })}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#06090F] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35"
          >
            <option value="all">All members</option>
            {members.map((m) => (
              <option key={m.uid} value={m.uid}>
                {m.name}
              </option>
            ))}
          </select>

          {/* Category */}
          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) =>
              onChangeFilters({ ...filters, category: e.target.value as ExpenseCategory | 'all' })
            }
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#06090F] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35"
          >
            <option value="all">All categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono tabular-nums">
              Showing {filtered.length} of {transactions.length}
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>
            <label className="inline-flex items-center gap-1.5">
              <span>From</span>
              <input
                type="date"
                aria-label="Filter from date"
                value={filters.fromDate}
                onChange={(e) => onChangeFilters({ ...filters, fromDate: e.target.value })}
                className="px-2 py-1 text-xs font-mono tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span>To</span>
              <input
                type="date"
                aria-label="Filter to date"
                value={filters.toDate}
                onChange={(e) => onChangeFilters({ ...filters, toDate: e.target.value })}
                className="px-2 py-1 text-xs font-mono tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 text-[#324EEF] dark:text-[#38BDF8] font-medium hover:underline"
            >
              <RotateCcw className="w-3 h-3" />
              Clear filters
            </button>
          )}
        </div>
      </section>

      {/* Transactions List */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {transactions.length === 0 ? 'No transactions yet' : 'No matching transactions'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {transactions.length === 0
                ? 'Expenses and settlements will appear here in chronological order.'
                : 'Try adjusting your filters or clearing the search query.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {filtered.map((tx) => {
              const isSettlement = tx.type === 'settlement';
              const recipientName = isSettlement
                ? memberName(tx.splits[0]?.uid ?? '')
                : null;
              return (
                <li
                  key={tx.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {tx.title}
                      </span>
                      <span className="text-xs text-slate-400" aria-hidden="true">·</span>
                      <span
                        className={`text-xs ${
                          isSettlement
                            ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {isSettlement ? 'Settlement' : CATEGORY_LABELS[tx.category]}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums">{formatShortDate(tx.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {isSettlement
                          ? `${memberName(tx.payerUid)} paid ${recipientName}`
                          : `Paid by ${memberName(tx.payerUid)}`}
                      </span>
                      {!isSettlement && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            Split among {tx.splits.length}{' '}
                            {tx.splits.length === 1 ? 'person' : 'people'}
                          </span>
                        </>
                      )}
                    </div>

                    {tx.note && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                        {tx.note}
                      </p>
                    )}

                    {!isSettlement && tx.splits.length > 0 && (
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 pt-0.5">
                        {tx.splits
                          .map((s) => `${memberName(s.uid).split(' ')[0]}: ${formatPaise(s.paise)}`)
                          .join('  ·  ')}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <span
                      className={`text-sm font-mono font-semibold tabular-nums ${
                        isSettlement
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {formatPaise(tx.amountPaise)}
                    </span>

                    <div className="flex items-center gap-1">
                      {!isSettlement && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEdit(tx)}
                            aria-label={`Edit '${tx.title}'`}
                            title="Edit expense"
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicate(tx)}
                            aria-label={`Duplicate '${tx.title}'`}
                            title="Duplicate with today's date"
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => onDelete(tx)}
                        aria-label={`Delete '${tx.title}'`}
                        title="Delete transaction"
                        className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
