import { useMemo, useState } from 'react';
import {
  formatPaise,
  parsePercentToBps,
  parseRupeesToPaise,
  splitEqualPaise,
  splitPercentPaise,
  splitSharesPaise,
} from '../domain/money';
import type { SplitMode } from '../domain/types';

const LAB_MEMBERS = [
  { uid: 'priya', name: 'Priya' },
  { uid: 'arjun', name: 'Arjun' },
  { uid: 'rohan', name: 'Rohan' },
];

const QUICK_AMOUNTS = ['100', '1000', '1179', '4400'];

export function SplitLabSection({ onOpenDemo }: { onOpenDemo: () => void }) {
  const [amountRaw, setAmountRaw] = useState('100');
  const [payerUid, setPayerUid] = useState('priya');
  const [mode, setMode] = useState<SplitMode>('equal');
  const [percents, setPercents] = useState<Record<string, string>>({
    priya: '33.34',
    arjun: '33.33',
    rohan: '33.33',
  });
  const [shares, setShares] = useState<Record<string, string>>({
    priya: '2',
    arjun: '1',
    rohan: '1',
  });

  const amountPaise = useMemo(() => parseRupeesToPaise(amountRaw), [amountRaw]);

  const result = useMemo(() => {
    const amt = amountPaise ?? 0;
    if (amt <= 0) {
      return { ok: false, splits: [], error: 'Enter a valid INR amount greater than ₹0.00.' };
    }
    if (mode === 'equal' || mode === 'exact') {
      return splitEqualPaise(
        amt,
        LAB_MEMBERS.map((m) => m.uid),
        payerUid
      );
    }
    if (mode === 'percent') {
      return splitPercentPaise(
        amt,
        LAB_MEMBERS.map((m) => ({
          uid: m.uid,
          bps: parsePercentToBps(percents[m.uid] ?? '0'),
        })),
        payerUid
      );
    }
    return splitSharesPaise(
      amt,
      LAB_MEMBERS.map((m) => {
        const raw = (shares[m.uid] ?? '0').trim();
        return { uid: m.uid, shares: /^\d+$/.test(raw) ? Number.parseInt(raw, 10) : null };
      }),
      payerUid
    );
  }, [amountPaise, mode, payerUid, percents, shares]);

  const splitMap = useMemo(() => {
    const m: Record<string, number> = {};
    for (const s of result.splits) m[s.uid] = s.paise;
    return m;
  }, [result.splits]);

  const baseShare = amountPaise ? Math.floor(amountPaise / LAB_MEMBERS.length) : 0;
  const remainderPaise = amountPaise ? amountPaise - baseShare * LAB_MEMBERS.length : 0;

  return (
    <section
      id="split-lab"
      className="py-10 lg:py-14"
    >
      <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Left explanatory column */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#324EEF] dark:text-[#38BDF8]">
              01 · Interactive Split Lab
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.08] [text-wrap:balance]">
              Try integer paise math live.
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Every rupee is stored as an integer (<code className="font-mono text-slate-900 dark:text-slate-200">₹10.50 = 1050</code>). Test ₹100 split across 3 roommates—notice how the leftover paisa goes cleanly to the payer instead of disappearing.
            </p>
          </div>

          <div className="space-y-2.5">
            <label htmlFor="lab-amount" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Bill amount (INR ₹)
            </label>
            <input
              id="lab-amount"
              type="text"
              inputMode="decimal"
              value={amountRaw}
              onChange={(e) => setAmountRaw(e.target.value)}
              className="w-full max-w-xs px-4 py-3 rounded-xl border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#0D1422] font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#324EEF]/40 focus:border-[#324EEF]"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {QUICK_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmountRaw(val)}
                  className={`px-3 py-1.5 text-xs font-mono tabular-nums rounded-lg border transition-colors ${
                    amountRaw === val
                      ? 'border-[#324EEF] bg-[#324EEF]/10 text-[#324EEF] dark:text-[#7C93FF]'
                      : 'border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-400 hover:border-slate-400 dark:hover:border-white/25'
                  }`}
                >
                  ₹{Number(val).toLocaleString('en-IN')}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Who paid (receives equal-split remainder)
            </span>
            <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.08]">
              {LAB_MEMBERS.map((m) => (
                <button
                  key={m.uid}
                  type="button"
                  aria-pressed={payerUid === m.uid}
                  onClick={() => setPayerUid(m.uid)}
                  className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors duration-100 whitespace-nowrap ${
                    payerUid === m.uid
                      ? 'bg-[#324EEF] text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {m.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right interactive ledger output */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B111E] overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.06]" role="tablist" aria-label="Split Lab mode">
              {([
                { id: 'equal', label: 'Equal' },
                { id: 'percent', label: 'Percent' },
                { id: 'shares', label: 'Shares' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={mode === tab.id}
                  onClick={() => setMode(tab.id)}
                  className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    mode === tab.id
                      ? 'bg-white dark:bg-[#172136] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {amountPaise !== null && (
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Total: {amountPaise.toLocaleString('en-IN')} paise
              </span>
            )}
          </div>

          <div className="divide-y divide-slate-200 dark:divide-white/[0.07]">
            {LAB_MEMBERS.map((member) => {
              const paise = splitMap[member.uid] ?? 0;
              const isPayer = member.uid === payerUid;
              const sharePct =
                amountPaise && amountPaise > 0 && result.ok
                  ? Math.round((paise / amountPaise) * 100)
                  : 0;
              const gotRemainder = mode === 'equal' && isPayer && remainderPaise > 0;

              return (
                <div
                  key={member.uid}
                  className="px-5 sm:px-6 py-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {member.name}
                      </span>
                      {isPayer && (
                        <span className="text-xs text-[#324EEF] dark:text-[#38BDF8]">
                          · payer{gotRemainder ? ` (+${remainderPaise}p remainder)` : ''}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-4">
                      {mode === 'percent' && (
                        <div className="relative w-20">
                          <input
                            type="text"
                            inputMode="decimal"
                            aria-label={`${member.name} lab percent`}
                            value={percents[member.uid] ?? '0'}
                            onChange={(e) =>
                              setPercents((prev) => ({ ...prev, [member.uid]: e.target.value }))
                            }
                            className="w-full pl-2 pr-5 py-1 text-right text-xs font-mono tabular-nums rounded-md border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#06090F] text-slate-900 dark:text-white"
                          />
                          <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                            %
                          </span>
                        </div>
                      )}

                      {mode === 'shares' && (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label={`${member.name} lab shares`}
                            value={shares[member.uid] ?? '0'}
                            onChange={(e) =>
                              setShares((prev) => ({ ...prev, [member.uid]: e.target.value }))
                            }
                            className="w-12 px-2 py-1 text-right text-xs font-mono tabular-nums rounded-md border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#06090F] text-slate-900 dark:text-white"
                          />
                          <span className="text-[11px] text-slate-400">wt</span>
                        </div>
                      )}

                      <div className="text-right min-w-[6.5rem]">
                        <p className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                          {result.ok ? formatPaise(paise) : '—'}
                        </p>
                        <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          {result.ok ? `${paise} p` : 'invalid'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Proportional visual bar */}
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isPayer
                          ? 'bg-[#324EEF] dark:bg-[#38BDF8]'
                          : 'bg-slate-400 dark:bg-slate-500'
                      }`}
                      style={{ width: `${Math.max(sharePct, result.ok && paise > 0 ? 3 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="px-5 sm:px-6 py-4 bg-slate-50 dark:bg-[#080D17] border-t border-slate-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            {result.ok && amountPaise !== null ? (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                Sum matches exactly: {formatPaise(result.splits.reduce((a, s) => a + s.paise, 0))} · 0 paise drift
              </p>
            ) : (
              <p role="alert" className="text-xs font-medium text-amber-700 dark:text-amber-400">
                {result.error}
              </p>
            )}

            <button
              type="button"
              onClick={onOpenDemo}
              className="text-xs font-medium text-[#324EEF] dark:text-[#38BDF8] hover:underline whitespace-nowrap"
            >
              Use inside full app →
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
