import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  KeyRound,
  LogOut,
  Menu,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';
import { firestoreGroupRepository } from './data/firestoreGroupRepository';
import { localGroupRepository } from './data/localGroupRepository';
import type { GroupRepository, SaveTransactionInput } from './data/groupRepository';
import {
  computeCategoryTotals,
  computeNetBalances,
  computeTotalGroupSpend,
  simplifyDebts,
} from './domain/balanceMath';
import { formatPaise, formatSignedPaise } from './domain/money';
import type {
  ExpenseCategory,
  GroupBundle,
  GroupMember,
  HistoryFilters,
  SimplifiedTransfer,
  TransactionRecord,
} from './domain/types';
import { ActivityTab } from './components/ActivityTab';
import { ArchitectureTab } from './components/ArchitectureTab';
import { AuthScreen } from './components/AuthScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpenseFormModal, type ExpenseModalMode } from './components/ExpenseFormModal';
import { CreateGroupModal, JoinGroupModal, RemoveMemberDialog } from './components/GroupModals';
import { MembersTab } from './components/MembersTab';
import { OverviewTab } from './components/OverviewTab';
import { SettlementModal } from './components/SettlementModal';
import { useAuthCubit } from './state/useAuthCubit';
import { useTheme } from './state/useTheme';

type DetailTab = 'overview' | 'activity' | 'members' | 'architecture';

const DEFAULT_FILTERS: HistoryFilters = {
  personUid: 'all',
  category: 'all',
  type: 'all',
  fromDate: '',
  toDate: '',
  query: '',
};

function SplitwiseWorkspace() {
  const { theme, toggleTheme } = useTheme();
  const auth = useAuthCubit();

  const repo: GroupRepository = useMemo(
    () => (auth.mode === 'firebase' ? firestoreGroupRepository : localGroupRepository),
    [auth.mode]
  );

  // GroupListCubit state
  const [bundles, setBundles] = useState<GroupBundle[]>([]);
  const [groupsLoading, setGroupsLoading] = useState(false);
  const [groupsError, setGroupsError] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  // Navigation & UI state
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [filters, setFilters] = useState<HistoryFilters>(DEFAULT_FILTERS);
  const [toast, setToast] = useState<string | null>(null);

  // Modal state
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [joinGroupOpen, setJoinGroupOpen] = useState(false);
  const [expenseModal, setExpenseModal] = useState<{
    open: boolean;
    mode: ExpenseModalMode;
    tx: TransactionRecord | null;
  }>({ open: false, mode: 'create', tx: null });
  const [settlementModal, setSettlementModal] = useState<{
    open: boolean;
    prefill: SimplifiedTransfer | null;
  }>({ open: false, prefill: null });
  const [memberToRemove, setMemberToRemove] = useState<GroupMember | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const refreshGroups = useCallback(
    async (preferGroupId?: string) => {
      if (!auth.user) return;
      setGroupsLoading(true);
      setGroupsError(null);
      try {
        const list = await repo.listGroupBundles(auth.user);
        setBundles(list);
        setSelectedGroupId((prev) => {
          const candidate = preferGroupId ?? prev;
          if (candidate && list.some((b) => b.group.id === candidate)) return candidate;
          return list[0]?.group.id ?? null;
        });
      } catch (err) {
        let message = 'Could not load groups.';
        if (err instanceof Error) {
          try {
            const parsed = JSON.parse(err.message);
            if (parsed && typeof parsed.error === 'string') message = parsed.error;
          } catch {
            message = err.message;
          }
        }
        setGroupsError(message);
      } finally {
        setGroupsLoading(false);
      }
    },
    [auth.user, repo]
  );

  useEffect(() => {
    if (!auth.authReady || !auth.user) {
      setBundles([]);
      setSelectedGroupId(null);
      return;
    }
    refreshGroups();
  }, [auth.authReady, auth.user, refreshGroups]);

  // Live Firestore subscription for the currently selected group
  useEffect(() => {
    if (auth.mode !== 'firebase' || !auth.user || !selectedGroupId || !repo.subscribeToGroup) {
      return;
    }
    const unsub = repo.subscribeToGroup(
      selectedGroupId,
      (updatedBundle) => {
        if (!updatedBundle) return;
        setBundles((prev) => {
          const exists = prev.some((b) => b.group.id === updatedBundle.group.id);
          if (!exists) return [updatedBundle, ...prev];
          return prev.map((b) =>
            b.group.id === updatedBundle.group.id ? updatedBundle : b
          );
        });
      },
      (err) => {
        console.error('Live group sync error:', err.message);
      }
    );
    return () => unsub();
  }, [auth.mode, auth.user, selectedGroupId, repo]);

  const activeBundle = useMemo(
    () => bundles.find((b) => b.group.id === selectedGroupId) ?? null,
    [bundles, selectedGroupId]
  );

  // Derived BalanceMath values (never stored!)
  const groupDerivations = useMemo(() => {
    if (!activeBundle) {
      return {
        netBalances: {} as Record<string, number>,
        simplified: [] as SimplifiedTransfer[],
        categoryTotals: { food: 0, rent: 0, travel: 0, utilities: 0, other: 0 },
        totalSpendPaise: 0,
      };
    }
    const memberUids = activeBundle.members.map((m) => m.uid);
    const netBalances = computeNetBalances(memberUids, activeBundle.transactions);
    const simplified = simplifyDebts(netBalances);
    const categoryTotals = computeCategoryTotals(activeBundle.transactions);
    const totalSpendPaise = computeTotalGroupSpend(activeBundle.transactions);
    return { netBalances, simplified, categoryTotals, totalSpendPaise };
  }, [activeBundle]);

  const userNetForBundle = useCallback(
    (bundle: GroupBundle): number => {
      if (!auth.user) return 0;
      const nets = computeNetBalances(
        bundle.members.map((m) => m.uid),
        bundle.transactions
      );
      return nets[auth.user.uid] ?? 0;
    },
    [auth.user]
  );

  const handleSelectGroup = (groupId: string) => {
    setSelectedGroupId(groupId);
    setFilters(DEFAULT_FILTERS);
    setMobileMenuOpen(false);
  };

  const handleCreateGroup = async (name: string) => {
    if (!auth.user) return;
    const created = await repo.createGroup(auth.user, name);
    await refreshGroups(created.group.id);
    setActiveTab('overview');
    showToast(`Created "${created.group.name}" · Code ${created.group.inviteCode}`);
  };

  const handleJoinGroup = async (code: string) => {
    if (!auth.user) return;
    const joined = await repo.joinGroupByCode(auth.user, code);
    await refreshGroups(joined.group.id);
    setActiveTab('overview');
    showToast(`Opened "${joined.group.name}"`);
  };

  const handleSaveExpense = async (input: SaveTransactionInput, editingTxId?: string) => {
    if (!auth.user || !activeBundle) return;
    if (editingTxId) {
      await repo.updateTransaction(activeBundle.group.id, editingTxId, input);
      showToast(`Updated "${input.title}"`);
    } else {
      await repo.addTransaction(activeBundle.group.id, auth.user, input);
      showToast(`Added "${input.title}" (${formatPaise(input.amountPaise)})`);
    }
    if (auth.mode === 'demo') await refreshGroups(activeBundle.group.id);
  };

  const handleSaveSettlement = async (input: SaveTransactionInput) => {
    if (!auth.user || !activeBundle) return;
    await repo.addTransaction(activeBundle.group.id, auth.user, input);
    if (auth.mode === 'demo') await refreshGroups(activeBundle.group.id);
    showToast(`Recorded settlement (${formatPaise(input.amountPaise)})`);
  };

  const handleDeleteTransaction = async (tx: TransactionRecord) => {
    if (!activeBundle) return;
    await repo.deleteTransaction(activeBundle.group.id, tx.id);
    if (auth.mode === 'demo') await refreshGroups(activeBundle.group.id);
    showToast(`Deleted "${tx.title}"`);
  };

  const handleAddMember = async (name: string) => {
    if (!activeBundle) return;
    await repo.addMember(activeBundle.group.id, name);
    if (auth.mode === 'demo') await refreshGroups(activeBundle.group.id);
    showToast(`Added ${name}`);
  };

  const handleConfirmRemoveMember = async (memberUid: string) => {
    if (!activeBundle) return;
    const targetName = activeBundle.members.find((m) => m.uid === memberUid)?.name ?? 'Member';
    await repo.removeMember(activeBundle.group.id, memberUid);
    if (auth.mode === 'demo') await refreshGroups(activeBundle.group.id);
    showToast(`Removed ${targetName}`);
  };

  const handleResetDemo = async () => {
    localGroupRepository.resetDemoData();
    await refreshGroups();
    setFilters(DEFAULT_FILTERS);
    showToast('Reset Goa Weekend Trip to initial entries');
  };

  const handleCopyInviteCode = async () => {
    if (!activeBundle) return;
    try {
      await navigator.clipboard.writeText(activeBundle.group.inviteCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCategoryJump = (category: ExpenseCategory) => {
    setFilters({ ...DEFAULT_FILTERS, category, type: 'expense' });
    setActiveTab('activity');
  };

  if (!auth.authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F3F4F6] dark:bg-[#06090F] text-slate-600 dark:text-slate-400 text-sm">
        Restoring session...
      </div>
    );
  }

  if (!auth.user || auth.mode === 'signed_out') {
    return (
      <AuthScreen
        loading={auth.loading}
        error={auth.error}
        theme={theme}
        onToggleTheme={toggleTheme}
        onClearError={auth.clearError}
        onGoogleSignIn={auth.signInWithGoogle}
        onEmailSignIn={auth.signInWithEmail}
        onEmailSignUp={auth.signUpWithEmail}
        onEnterDemo={auth.enterDemoMode}
      />
    );
  }

  const yourNetPaise = activeBundle
    ? groupDerivations.netBalances[auth.user.uid] ?? 0
    : 0;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#0B111E]">
      <div className="px-5 h-16 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between shrink-0">
        <span className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
          Splitwise Club
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Group actions */}
      <div className="p-4 space-y-2 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            setCreateGroupOpen(true);
            setMobileMenuOpen(false);
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          New group
        </button>
        <button
          type="button"
          onClick={() => {
            setJoinGroupOpen(true);
            setMobileMenuOpen(false);
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <KeyRound className="w-3.5 h-3.5" />
          Join with code
        </button>
      </div>

      {/* Groups list */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Groups">
        <p className="px-2.5 pb-1.5 pt-1 text-xs font-medium text-slate-400 dark:text-slate-500">
          Your groups
        </p>

        {groupsLoading && bundles.length === 0 ? (
          <div className="space-y-2 px-2">
            <div className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
            <div className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
          </div>
        ) : bundles.length === 0 ? (
          <p className="px-2.5 py-4 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            No groups yet. Create one or join with an invite code.
          </p>
        ) : (
          bundles.map((bundle) => {
            const selected = bundle.group.id === selectedGroupId;
            const net = userNetForBundle(bundle);
            const netClass =
              net > 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : net < 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-slate-500 dark:text-slate-400';

            return (
              <button
                key={bundle.group.id}
                type="button"
                onClick={() => handleSelectGroup(bundle.group.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors ${
                  selected
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="text-sm font-medium truncate">{bundle.group.name}</div>
                <div className="mt-0.5 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 dark:text-slate-400 truncate">
                    {bundle.members.length} members
                  </span>
                  <span className={`font-mono tabular-nums font-medium shrink-0 ${netClass}`}>
                    {formatSignedPaise(net)}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </nav>

      {/* Account Footer */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 shrink-0">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
            {auth.user.displayName}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {auth.mode === 'demo' ? 'Stored locally · Sign in to sync' : 'Cloud Firestore synced'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>

          {auth.mode === 'demo' && (
            <button
              type="button"
              onClick={handleResetDemo}
              title="Reset trip data"
              aria-label="Reset trip data"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={auth.signOut}
            aria-label="Sign out"
            title="Sign out"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-600 hover:border-rose-200 dark:hover:text-rose-400 dark:hover:border-rose-900 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F3F4F6] dark:bg-[#06090F] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0B111E] h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-72 max-w-[85vw] bg-white dark:bg-[#0B111E] h-full border-r border-slate-200 dark:border-white/[0.08]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="h-16 px-4 sm:px-8 border-b border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0B111E]/90 backdrop-blur-md flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open groups menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
                {activeBundle ? activeBundle.group.name : 'Groups'}
              </h1>
            </div>
          </div>

          {activeBundle && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSettlementModal({ open: true, prefill: null })}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-white/[0.14] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Settle up</span>
              </button>
              <button
                type="button"
                onClick={() => setExpenseModal({ open: true, mode: 'create', tx: null })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#324EEF] text-white hover:bg-[#243CD4] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add expense
              </button>
            </div>
          )}
        </header>

        {/* Body */}
        <main className="flex-1 px-4 sm:px-8 py-6 max-w-6xl w-full mx-auto space-y-6">
          {groupsError && (
            <div
              role="alert"
              className="p-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-sm text-rose-700 dark:text-rose-300 flex items-center justify-between gap-4"
            >
              <span>{groupsError}</span>
              <button
                type="button"
                onClick={() => refreshGroups()}
                className="text-xs font-medium underline whitespace-nowrap"
              >
                Retry
              </button>
            </div>
          )}

          {!activeBundle && !groupsLoading ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-4">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Create or join your first roommate group
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Keep track of shared rent, groceries, utilities, and weekend trips with exact integer paise math.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateGroupOpen(true)}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-[#324EEF] text-white hover:bg-[#243CD4] transition-colors"
                >
                  Create group
                </button>
                <button
                  type="button"
                  onClick={() => setJoinGroupOpen(true)}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  Join with code
                </button>
              </div>
            </div>
          ) : activeBundle ? (
            <>
              {/* Metadata line (Zero-pill!) + Summary Strip */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>Currency {activeBundle.group.currency}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeBundle.members.length} members</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeBundle.transactions.length} transactions</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyInviteCode}
                    className="inline-flex items-center gap-1.5 font-mono text-slate-700 dark:text-slate-300 hover:text-[#324EEF] dark:hover:text-[#38BDF8] transition-colors whitespace-nowrap"
                  >
                    Code {activeBundle.group.inviteCode}
                    {copiedCode ? (
                      <Check className="w-3 h-3 text-emerald-500" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                </div>

                {/* 4-column flat summary row */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-slate-200 dark:border-slate-800 py-4">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Total spend</p>
                    <p className="mt-1 text-xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatPaise(groupDerivations.totalSpendPaise)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Your net balance</p>
                    <p
                      className={`mt-1 text-xl font-mono font-semibold tabular-nums ${
                        yourNetPaise > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : yourNetPaise < 0
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {formatSignedPaise(yourNetPaise)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Transfers to settle</p>
                    <p className="mt-1 text-xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {groupDerivations.simplified.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Members</p>
                    <p className="mt-1 text-xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {activeBundle.members.length}
                    </p>
                  </div>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex items-center gap-0.5 sm:gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto" role="tablist" aria-label="Group sections">
                {(
                  [
                    { id: 'overview', label: 'Overview', mobileLabel: 'Overview' },
                    { id: 'activity', label: `Activity (${activeBundle.transactions.length})`, mobileLabel: `Activity (${activeBundle.transactions.length})` },
                    { id: 'members', label: 'Members', mobileLabel: 'Members' },
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-[#324EEF] dark:border-[#38BDF8] text-slate-900 dark:text-white'
                          : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <span className="sm:hidden">{tab.mobileLabel}</span>
                      <span className="hidden sm:inline">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Active Tab Panel */}
              {activeTab === 'overview' && (
                <OverviewTab
                  members={activeBundle.members}
                  currentUid={auth.user.uid}
                  netBalances={groupDerivations.netBalances}
                  simplifiedDebts={groupDerivations.simplified}
                  categoryTotals={groupDerivations.categoryTotals}
                  totalSpendPaise={groupDerivations.totalSpendPaise}
                  transactionCount={activeBundle.transactions.length}
                  onSettleTransfer={(transfer) =>
                    setSettlementModal({ open: true, prefill: transfer })
                  }
                  onAddExpense={() =>
                    setExpenseModal({ open: true, mode: 'create', tx: null })
                  }
                  onSelectCategoryFilter={handleCategoryJump}
                />
              )}

              {activeTab === 'activity' && (
                <ActivityTab
                  members={activeBundle.members}
                  transactions={activeBundle.transactions}
                  filters={filters}
                  onChangeFilters={setFilters}
                  onResetFilters={() => setFilters(DEFAULT_FILTERS)}
                  onEdit={(tx) => setExpenseModal({ open: true, mode: 'edit', tx })}
                  onDuplicate={(tx) => setExpenseModal({ open: true, mode: 'duplicate', tx })}
                  onDelete={handleDeleteTransaction}
                />
              )}

              {activeTab === 'members' && (
                <MembersTab
                  group={activeBundle.group}
                  members={activeBundle.members}
                  currentUid={auth.user.uid}
                  netBalances={groupDerivations.netBalances}
                  onAddMember={handleAddMember}
                  onRequestRemove={(member) => setMemberToRemove(member)}
                />
              )}

              {activeTab === 'architecture' && <ArchitectureTab />}

              {/* Quiet bottom footer keeping architecture & rules at the back */}
              <footer className="pt-8 pb-4 border-t border-slate-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
                <span>Balances are derived live from transactions · INR Paise</span>
                <button
                  type="button"
                  onClick={() => setActiveTab(activeTab === 'architecture' ? 'overview' : 'architecture')}
                  className="hover:text-slate-900 dark:hover:text-white underline-offset-4 hover:underline transition-colors"
                >
                  {activeTab === 'architecture' ? 'Back to Overview' : 'How data is stored & security rules'}
                </button>
              </footer>
            </>
          ) : (
            <div className="space-y-4">
              <div className="h-20 rounded-xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
              <div className="h-64 rounded-xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
            </div>
          )}
        </main>
      </div>

      {/* Modals */}
      <CreateGroupModal
        open={createGroupOpen}
        onClose={() => setCreateGroupOpen(false)}
        onCreate={handleCreateGroup}
      />

      <JoinGroupModal
        open={joinGroupOpen}
        demoMode={auth.mode === 'demo'}
        onClose={() => setJoinGroupOpen(false)}
        onJoin={handleJoinGroup}
      />

      {activeBundle && (
        <>
          <ExpenseFormModal
            open={expenseModal.open}
            mode={expenseModal.mode}
            members={activeBundle.members}
            currentUid={auth.user.uid}
            initialTx={expenseModal.tx}
            onClose={() => setExpenseModal({ open: false, mode: 'create', tx: null })}
            onSave={handleSaveExpense}
          />

          <SettlementModal
            open={settlementModal.open}
            members={activeBundle.members}
            currentUid={auth.user.uid}
            prefill={settlementModal.prefill}
            onClose={() => setSettlementModal({ open: false, prefill: null })}
            onSave={handleSaveSettlement}
          />

          <RemoveMemberDialog
            member={memberToRemove}
            balancePaise={
              memberToRemove ? groupDerivations.netBalances[memberToRemove.uid] ?? 0 : 0
            }
            onClose={() => setMemberToRemove(null)}
            onConfirm={handleConfirmRemoveMember}
          />
        </>
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SplitwiseWorkspace />
    </ErrorBoundary>
  );
}
