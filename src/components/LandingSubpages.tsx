import { useState } from 'react';
import { ArrowRight, Check, Copy } from 'lucide-react';
import firestoreRulesText from '../../firestore.rules?raw';
import { ArchitectureDiagram } from './ArchitectureDiagram';

const PAISE_IMG = '/src/assets/images/bento_paise_precision_1798452852436.jpg';
const GRAPH_IMG = '/src/assets/images/bento_debt_graph_1798452852708.jpg';

export function FeaturesSubpage({ onOpenDemo }: { onOpenDemo: () => void }) {
  const [simplifyPreview, setSimplifyPreview] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText('GOA2026');
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 lg:py-14 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2.5">
          <p className="text-xs font-medium text-[#324EEF] dark:text-[#38BDF8]">
            02 · Features
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.08] [text-wrap:balance]">
            Every detail built to stop balance bugs.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Zero floating-point math, greedy debt simplification, partial settlements, invite codes, and multi-facet activity filters.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenDemo}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold rounded-xl bg-[#324EEF] text-white hover:bg-[#243CD4] transition-colors whitespace-nowrap shrink-0"
        >
          Open App
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Featured Wide Card 01 */}
        <article className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0B111E] overflow-hidden grid sm:grid-cols-12">
          <div className="sm:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-2.5">
              <p className="text-xs font-mono text-[#324EEF] dark:text-[#38BDF8]">01.</p>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                Integer Paise Precision
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Zero floating-point math anywhere in the domain layer. All splits are computed using integer division and basis points so totals cannot drift by even ₹0.01.
              </p>
            </div>
            <div className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 space-y-1 pt-3 border-t border-slate-200 dark:border-white/[0.08]">
              <p>Equal · Exact · Percent (bps) · Shares</p>
              <p className="text-amber-600 dark:text-amber-400">Blocks save on any split mismatch</p>
            </div>
          </div>
          <div className="sm:col-span-6 min-h-[220px] bg-[#06090F] relative">
            <img
              src={PAISE_IMG}
              alt="Stacked dark titanium and frosted glacial glass coins in exact alignment"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </article>

        {/* Card 02: Interactive Debt Simplification */}
        <article className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0B111E] overflow-hidden flex flex-col">
          <div className="h-44 bg-[#06090F] relative overflow-hidden">
            <img
              src={GRAPH_IMG}
              alt="Three translucent crystal spheres connected by a single glowing glacial blue arc"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0B111E] via-transparent to-transparent"
            />
          </div>
          <div className="p-6 flex-1 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-mono text-[#324EEF] dark:text-[#38BDF8]">02.</p>
                <button
                  type="button"
                  onClick={() => setSimplifyPreview((v) => !v)}
                  className="text-xs font-medium text-[#324EEF] dark:text-[#38BDF8] hover:underline"
                >
                  {simplifyPreview ? 'Show raw IOUs' : 'Simplify graph'}
                </button>
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Simplified Debt Graph
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Net balances stay visible while a second list collapses chained IOUs into the fewest real-world transfers.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#06090F] border border-slate-200 dark:border-white/[0.08] font-mono text-xs tabular-nums space-y-1.5">
              {simplifyPreview ? (
                <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 font-medium">
                  <span>A → C</span>
                  <span>₹500.00 (1 transfer)</span>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span>A → B</span>
                    <span>₹500.00</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span>B → C</span>
                    <span>₹500.00</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </article>

        {/* Card 03: Partial Settlements */}
        <article className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0B111E] p-6 space-y-4">
          <p className="text-xs font-mono text-[#324EEF] dark:text-[#38BDF8]">03.</p>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Partial Settlements
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            “Priya paid Arjun ₹200” records as its own transaction, reducing debt cleanly without pretending the entire bill is settled.
          </p>
          <div className="pt-3 border-t border-slate-200 dark:border-white/[0.08] font-mono text-xs tabular-nums flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">Priya → Arjun</span>
            <span className="text-emerald-700 dark:text-emerald-400 font-medium">-₹200.00 debt</span>
          </div>
        </article>

        {/* Card 04: Invite Codes & Admin Safety */}
        <article className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0B111E] p-6 space-y-4">
          <p className="text-xs font-mono text-[#324EEF] dark:text-[#38BDF8]">04.</p>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Invite Codes &amp; Admin Safety
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Share a short code so roommates join directly. Removing someone with a non-zero balance triggers a confirmation warning first.
          </p>
          <div className="pt-3 border-t border-slate-200 dark:border-white/[0.08] flex items-center justify-between">
            <span className="font-mono text-xs tracking-widest text-slate-900 dark:text-white font-semibold">
              GOA2026
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#324EEF] dark:text-[#38BDF8] hover:underline"
            >
              {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copiedCode ? 'Copied' : 'Copy code'}
            </button>
          </div>
        </article>

        {/* Card 05: Monthly Categories & Filters */}
        <article className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0B111E] p-6 space-y-4">
          <p className="text-xs font-mono text-[#324EEF] dark:text-[#38BDF8]">05.</p>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Monthly Categories &amp; Filters
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Filter activity by person, category, type, or date range. Duplicate recurring bills like rent or Wi-Fi with today’s date in one click.
          </p>
          <div className="pt-3 border-t border-slate-200 dark:border-white/[0.08] space-y-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="w-2 h-2 rounded-xs bg-[#324EEF] dark:bg-[#5B77FF]" />
                Travel · 80%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="w-2 h-2 rounded-xs bg-[#0EA5E9] dark:bg-[#38BDF8]" />
                Food · 20%
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-white/[0.08] flex gap-0.5 p-0.5 overflow-hidden">
              <div className="bg-[#324EEF] dark:bg-[#5B77FF] h-full rounded-l-full shrink-0" style={{ width: '80%' }} />
              <div className="bg-[#0EA5E9] dark:bg-[#38BDF8] h-full rounded-r-full shrink-0" style={{ width: '20%' }} />
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}

const SCHEMA_ROWS = [
  { path: 'users/{uid}', fields: 'displayName, email, createdAt (owner-only read)' },
  { path: 'inviteCodes/{code}', fields: 'groupId, adminUid, createdAt (point get only, no list)' },
  { path: 'groups/{groupId}', fields: 'name, currency INR, inviteCode, adminUid, memberUids[]' },
  { path: 'groups/{groupId}/members/{uid}', fields: 'name, role (admin | member), joinedAt' },
  { path: 'groups/{groupId}/transactions/{id}', fields: 'type, title, amountPaise, date, category, note, payerUid, splits[{uid, paise}]' },
];

export function ArchitectureSubpage() {
  const [copiedRules, setCopiedRules] = useState(false);

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(firestoreRulesText);
      setCopiedRules(true);
      setTimeout(() => setCopiedRules(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 lg:py-14 space-y-10">
      <div className="max-w-2xl space-y-2.5">
        <p className="text-xs font-medium text-[#324EEF] dark:text-[#38BDF8]">
          03 · Architecture &amp; Security Rules
        </p>
        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.08] [text-wrap:balance]">
          How data is stored.
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
          Balances are not stored. Every screen derives them live from the transaction log, protected by membership-only Firestore rules.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 space-y-6">
          <ArchitectureDiagram />

          <section className="rounded-xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0B111E] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-white/[0.08]">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Firestore collections
              </h2>
            </div>
            <ul className="divide-y divide-slate-200 dark:divide-white/[0.07] text-xs">
              {SCHEMA_ROWS.map((row) => (
                <li key={row.path} className="px-5 py-3 flex flex-col gap-1">
                  <code className="font-mono font-semibold text-[#324EEF] dark:text-[#38BDF8]">
                    {row.path}
                  </code>
                  <span className="text-slate-600 dark:text-slate-400">{row.fields}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              firestore.rules
            </h2>
            <button
              type="button"
              onClick={handleCopyRules}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-white/[0.14] text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
            >
              {copiedRules ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedRules ? 'Copied' : 'Copy rules'}
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0B111E] overflow-hidden">
            <pre className="p-5 text-xs font-mono leading-relaxed text-slate-700 dark:text-slate-300 overflow-x-auto max-h-[520px] bg-slate-50 dark:bg-[#070B14]">
              <code>{firestoreRulesText}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
