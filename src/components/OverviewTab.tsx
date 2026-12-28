import { ArrowRight } from 'lucide-react';
import { formatPaise, formatSignedPaise } from '../domain/money';
import {
  CATEGORY_LABELS,
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
  type GroupMember,
  type SimplifiedTransfer,
} from '../domain/types';

interface OverviewTabProps {
  members: GroupMember[];
  currentUid: string;
  netBalances: Record<string, number>;
  simplifiedDebts: SimplifiedTransfer[];
  categoryTotals: Record<ExpenseCategory, number>;
  totalSpendPaise: number;
  transactionCount: number;
  onSettleTransfer: (transfer: SimplifiedTransfer) => void;
  onAddExpense: () => void;
  onSelectCategoryFilter: (category: ExpenseCategory) => void;
}

export function OverviewTab({
  members,
  currentUid,
  netBalances,
  simplifiedDebts,
  categoryTotals,
  totalSpendPaise,
  transactionCount,
  onSettleTransfer,
  onAddExpense,
  onSelectCategoryFilter,
}: OverviewTabProps) {
  const memberName = (uid: string) =>
    members.find((m) => m.uid === uid)?.name ?? 'Former member';

  // Include any UIDs present in transactions even if later removed from group
  const balanceEntries = Array.from(
    new Set([...members.map((m) => m.uid), ...Object.keys(netBalances)])
  ).map((uid) => ({
    uid,
    name: memberName(uid),
    paise: netBalances[uid] ?? 0,
  })).sort((a, b) => b.paise - a.paise);

  if (transactionCount === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          No expenses recorded yet
        </h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Add the first shared expense to compute exact net balances, simplified transfers, and category totals.
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={onAddExpense}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-[#324EEF] text-white hover:bg-[#243CD4] transition-colors"
          >
            Add first expense
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left column: Simplified Debts + Net Balances */}
      <div className="lg:col-span-7 space-y-6">
        {/* Simplified Who Pays Whom */}
        <section className="rounded-xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0B111E] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Who pays whom
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Minimum transfers derived from net balances (A → B → C collapses to A → C).
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {simplifiedDebts.length} {simplifiedDebts.length === 1 ? 'transfer' : 'transfers'}
            </span>
          </div>

          {simplifiedDebts.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              All settled up. Every member’s net balance is ₹0.00.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-white/[0.07]">
              {simplifiedDebts.map((t) => (
                <li
                  key={`${t.fromUid}-${t.toUid}`}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <div className="flex items-center gap-2 text-sm min-w-0">
                    <span className="font-medium text-slate-900 dark:text-white truncate">
                      {memberName(t.fromUid)}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#324EEF] dark:text-[#38BDF8] shrink-0" aria-hidden="true" />
                    <span className="font-medium text-slate-900 dark:text-white truncate">
                      {memberName(t.toUid)}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <span className="text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatPaise(t.amountPaise)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSettleTransfer(t)}
                      aria-label={`Settle ${memberName(t.fromUid)} to ${memberName(t.toUid)}`}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-white/[0.14] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.07] transition-colors whitespace-nowrap"
                    >
                      Settle
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Member Net Balances */}
        <section className="rounded-xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0B111E] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Net balances
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Computed live from {transactionCount} {transactionCount === 1 ? 'transaction' : 'transactions'}. Zero-sum invariant preserved.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Sum: {formatPaise(Object.values(netBalances).reduce((a, b) => a + b, 0))}
            </span>
          </div>

          <ul className="divide-y divide-slate-200 dark:divide-white/[0.07]">
            {balanceEntries.map((entry) => {
              const isYou = entry.uid === currentUid;
              const isPositive = entry.paise > 0;
              const isNegative = entry.paise < 0;
              const stateLabel = isPositive ? 'gets back' : isNegative ? 'owes' : 'settled';
              const valueClass = isPositive
                ? 'text-emerald-700 dark:text-emerald-400'
                : isNegative
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-slate-500 dark:text-slate-400';

              return (
                <li
                  key={entry.uid}
                  className="px-5 py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <span className="text-sm font-medium text-slate-900 dark:text-white">
                      {entry.name}
                    </span>
                    {isYou && (
                      <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">· you</span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {stateLabel}
                    </span>
                    <span className={`text-sm font-mono font-semibold tabular-nums min-w-[6.5rem] text-right ${valueClass}`}>
                      {formatSignedPaise(entry.paise)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {/* Right column: Category Spending Summary */}
      <div className="lg:col-span-5">
        <section className="rounded-xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0B111E] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-white/[0.08]">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Spending by category
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Expenses only. Settlements are excluded to avoid double-counting.
            </p>
          </div>

          <div className="p-5 space-y-4">
            {EXPENSE_CATEGORIES.map(({ value }) => {
              const amount = categoryTotals[value] ?? 0;
              const pct = totalSpendPaise > 0 ? Math.round((amount / totalSpendPaise) * 100) : 0;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => onSelectCategoryFilter(value)}
                  className="w-full text-left group space-y-1.5"
                >
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800 dark:text-slate-200 group-hover:text-[#324EEF] dark:group-hover:text-[#38BDF8] transition-colors">
                      {CATEGORY_LABELS[value]}
                    </span>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-slate-400 font-mono tabular-nums">{pct}%</span>
                      <span className="font-mono font-medium tabular-nums text-slate-900 dark:text-white min-w-[5.5rem] text-right">
                        {formatPaise(amount)}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-white/[0.07] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#324EEF] dark:bg-[#38BDF8] transition-all duration-300"
                      style={{ width: `${Math.max(pct, amount > 0 ? 2 : 0)}%` }}
                    />
                  </div>
                </button>
              );
            })}

            <div className="pt-4 mt-2 border-t border-slate-200 dark:border-white/[0.08] flex items-center justify-between text-sm">
              <span className="font-medium text-slate-600 dark:text-slate-400">Total group spend</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {formatPaise(totalSpendPaise)}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
