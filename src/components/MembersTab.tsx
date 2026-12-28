import { useState, type FormEvent } from 'react';
import { Check, Copy, Trash2, UserPlus } from 'lucide-react';
import { formatSignedPaise } from '../domain/money';
import { MAX_MEMBER_NAME_LENGTH, type GroupMember, type GroupRecord } from '../domain/types';

interface MembersTabProps {
  group: GroupRecord;
  members: GroupMember[];
  currentUid: string;
  netBalances: Record<string, number>;
  onAddMember: (name: string) => Promise<void>;
  onRequestRemove: (member: GroupMember) => void;
}

export function MembersTab({
  group,
  members,
  currentUid,
  netBalances,
  onAddMember,
  onRequestRemove,
}: MembersTabProps) {
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isAdmin = group.adminUid === currentUid;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(group.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable in some sandboxes
    }
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setError('Enter a roommate name.');
      return;
    }
    setAdding(true);
    setError(null);
    try {
      await onAddMember(newName.trim());
      setNewName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add member.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Member List */}
      <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Members
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Only the admin can remove a member. Removing someone with a non-zero balance triggers a warning.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {members.length}
          </span>
        </div>

        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {members.map((member) => {
            const bal = netBalances[member.uid] ?? 0;
            const isMemberAdmin = member.uid === group.adminUid;
            const canRemove = isAdmin && !isMemberAdmin;
            const balClass =
              bal > 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : bal < 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-slate-500 dark:text-slate-400';

            return (
              <li key={member.uid} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {member.name}
                    {member.uid === currentUid && (
                      <span className="ml-1.5 text-xs font-normal text-slate-400">· you</span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isMemberAdmin ? 'Admin' : 'Member'}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className={`text-sm font-mono tabular-nums font-medium ${balClass}`}>
                    {formatSignedPaise(bal)}
                  </span>
                  {canRemove && (
                    <button
                      type="button"
                      onClick={() => onRequestRemove(member)}
                      aria-label={`Remove ${member.name}`}
                      className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Invite Code & Quick Add */}
      <div className="lg:col-span-5 space-y-6">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Share invite code
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Roommates can join directly using this short code without creating duplicate placeholders.
            </p>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
            <span className="font-mono text-lg font-semibold tracking-widest text-slate-900 dark:text-slate-100">
              {group.inviteCode}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </section>

        {isAdmin && (
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Add a roommate manually
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Useful when testing balances or adding someone before they sign up.
              </p>
            </div>
            <form onSubmit={handleAdd} className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={MAX_MEMBER_NAME_LENGTH}
                  aria-label="Roommate name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Kabir Sharma"
                  className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#06090F] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35"
                />
                <button
                  type="submit"
                  disabled={adding}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
              {error && (
                <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
