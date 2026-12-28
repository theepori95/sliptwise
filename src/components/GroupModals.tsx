import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle } from 'lucide-react';
import { formatSignedPaise } from '../domain/money';
import { MAX_GROUP_NAME_LENGTH, type GroupMember } from '../domain/types';
import { Modal } from './Modal';

interface CreateGroupModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string) => Promise<void>;
}

export function CreateGroupModal({ open, onClose, onCreate }: CreateGroupModalProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName('');
    setError(null);
  }, [open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Enter a group name.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onCreate(name.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create group.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Create group"
      subtitle="Default currency is INR (₹). An invite code is generated automatically."
      onClose={onClose}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="create-group-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Group name
          </label>
          <input
            id="create-group-name"
            type="text"
            maxLength={MAX_GROUP_NAME_LENGTH}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Hostel Block C, Coorg Trip"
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
            {submitting ? 'Creating...' : 'Create group'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface JoinGroupModalProps {
  open: boolean;
  demoMode: boolean;
  onClose: () => void;
  onJoin: (inviteCode: string) => Promise<void>;
}

export function JoinGroupModal({ open, demoMode, onClose, onJoin }: JoinGroupModalProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCode('');
    setError(null);
  }, [open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) {
      setError('Enter the invite code shared by your roommate.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onJoin(cleaned);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join group.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Join with invite code"
      subtitle={
        demoMode
          ? 'Try the trip group code GOA2026.'
          : 'Enter the 6-character code shared by the group admin.'
      }
      onClose={onClose}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="join-invite-code" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Invite code
          </label>
          <input
            id="join-invite-code"
            type="text"
            maxLength={12}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="e.g. GOA2026"
            className="w-full px-3 py-2 text-sm font-mono tracking-wider uppercase rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/35"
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
            {submitting ? 'Joining...' : 'Join group'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface RemoveMemberDialogProps {
  member: GroupMember | null;
  balancePaise: number;
  onClose: () => void;
  onConfirm: (memberUid: string) => Promise<void>;
}

export function RemoveMemberDialog({
  member,
  balancePaise,
  onClose,
  onConfirm,
}: RemoveMemberDialogProps) {
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!member) return null;
  const nonZero = balancePaise !== 0;

  const handleConfirm = async () => {
    setRemoving(true);
    setError(null);
    try {
      await onConfirm(member.uid);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove member.');
    } finally {
      setRemoving(false);
    }
  };

  return (
    <Modal open={Boolean(member)} title={`Remove ${member.name}?`} onClose={onClose} maxWidthClass="max-w-md">
      <div className="space-y-4">
        {nonZero ? (
          <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed space-y-1">
              <p className="font-semibold">Non-zero balance warning</p>
              <p>
                {member.name} currently has a net balance of{' '}
                <span className="font-mono font-semibold tabular-nums">{formatSignedPaise(balancePaise)}</span>.
                Removing them will not delete past expenses, so settle up first if needed.
              </p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {member.name} is completely settled up (₹0.00). Remove them from this group?
          </p>
        )}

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
            type="button"
            onClick={handleConfirm}
            disabled={removing}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors disabled:opacity-50"
          >
            {removing ? 'Removing...' : nonZero ? 'Remove anyway' : 'Remove member'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
