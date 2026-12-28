import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import firestoreRulesText from '../../firestore.rules?raw';
import { ArchitectureDiagram } from './ArchitectureDiagram';

const SCHEMA_ROWS = [
  {
    path: 'users/{uid}',
    fields: 'displayName, email, createdAt (owner-only read)',
  },
  {
    path: 'inviteCodes/{code}',
    fields: 'groupId, adminUid, createdAt (point get only, no list)',
  },
  {
    path: 'groups/{groupId}',
    fields: 'name, currency INR, inviteCode, adminUid, memberUids[]',
  },
  {
    path: 'groups/{groupId}/members/{uid}',
    fields: 'name, role (admin | member), joinedAt',
  },
  {
    path: 'groups/{groupId}/transactions/{id}',
    fields: 'type (expense | settlement), title, amountPaise, date, category, note, payerUid, splits[{uid, paise}]',
  },
];

export function ArchitectureTab() {
  const [copied, setCopied] = useState(false);

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(firestoreRulesText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div>
          <h3 className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            How data is stored
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Balances are not stored. Every screen derives them from transactions.
          </p>
        </div>
        <ArchitectureDiagram />
      </section>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Firestore collections &amp; schema
          </h3>
        </div>
        <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
          {SCHEMA_ROWS.map((row) => (
            <li
              key={row.path}
              className="px-5 py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-6"
            >
              <code className="font-mono text-slate-900 dark:text-slate-100 font-medium sm:w-80 shrink-0">
                {row.path}
              </code>
              <span className="text-slate-600 dark:text-slate-400">{row.fields}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              firestore.rules
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Users can read and write only groups they belong to. All amounts and keys are strictly validated.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyRules}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy rules'}
          </button>
        </div>
        <pre className="p-5 text-xs font-mono leading-relaxed text-slate-800 dark:text-slate-200 overflow-x-auto max-h-96 bg-slate-50 dark:bg-slate-950">
          <code>{firestoreRulesText}</code>
        </pre>
      </section>
    </div>
  );
}
