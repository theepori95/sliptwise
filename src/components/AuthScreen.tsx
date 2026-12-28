import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Compass,
  KeyRound,
  Layers,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  UserRound,
} from 'lucide-react';
import { useHashRoute, type SiteRoute } from '../state/useHashRoute';
import { IcebergScene } from './IcebergScene';
import { ArchitectureSubpage, FeaturesSubpage } from './LandingSubpages';
import { SplitLabSection } from './SplitLabSection';

interface AuthScreenProps {
  loading: boolean;
  error: string | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onClearError: () => void;
  onGoogleSignIn: () => void;
  onEmailSignIn: (email: string, password: string) => void;
  onEmailSignUp: (name: string, email: string, password: string) => void;
  onEnterDemo: () => void;
}

const BOTTOM_SECTIONS: Array<{
  route: Exclude<SiteRoute, '/'>;
  index: string;
  title: string;
  subtitle: string;
  icon: typeof SlidersHorizontal;
}> = [
  {
    route: '/features',
    index: '01',
    title: 'Features',
    subtitle: 'Paise precision, debt simplification, partial settlements, and filters.',
    icon: Layers,
  },
  {
    route: '/split-lab',
    index: '02',
    title: 'Split Lab',
    subtitle: 'Test equal, percent, and share splits with live integer paise math.',
    icon: SlidersHorizontal,
  },
  {
    route: '/account',
    index: '03',
    title: 'Account & Cloud Sync',
    subtitle: 'Optional Google or email sign-in to sync your trip group across devices.',
    icon: UserRound,
  },
  {
    route: '/architecture',
    index: '04',
    title: 'How Data Is Stored',
    subtitle: 'Architecture diagram, Firestore schema, and membership security rules.',
    icon: ShieldCheck,
  },
];

export function AuthScreen({
  loading,
  error,
  theme,
  onToggleTheme,
  onClearError,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onEnterDemo: onOpenApp,
}: AuthScreenProps) {
  const { route, navigate } = useHashRoute();
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [quickCode, setQuickCode] = useState('GOA2026');
  const [quickCodeHint, setQuickCodeHint] = useState<string | null>(null);

  // Scroll-dive refs (updated imperatively at 60fps)
  const stageRef = useRef<HTMLDivElement | null>(null);
  const scrollProgressRef = useRef(0);
  const surfaceCopyRef = useRef<HTMLDivElement | null>(null);
  const deepCopyRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const depthLabelRef = useRef<HTMLSpanElement | null>(null);
  const hubRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (route !== '/') {
      scrollProgressRef.current = 0;
      return;
    }

    const updateScroll = () => {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const maxScroll = Math.max(el.offsetHeight - window.innerHeight + 64, 1);
      const raw = (-rect.top) / maxScroll;
      const p = Math.min(Math.max(raw, 0), 1);
      scrollProgressRef.current = p;

      if (surfaceCopyRef.current) {
        const surfaceOpacity = Math.max(0, 1 - p * 2.4);
        surfaceCopyRef.current.style.opacity = surfaceOpacity.toFixed(3);
        surfaceCopyRef.current.style.transform = `translate3d(0, ${(-p * 36).toFixed(1)}px, 0)`;
        surfaceCopyRef.current.style.pointerEvents = surfaceOpacity > 0.15 ? 'auto' : 'none';
      }

      if (deepCopyRef.current) {
        const deepOpacity = Math.min(1, Math.max(0, (p - 0.38) * 2.3));
        deepCopyRef.current.style.opacity = deepOpacity.toFixed(3);
        deepCopyRef.current.style.transform = `translate3d(0, ${((1 - deepOpacity) * 28).toFixed(1)}px, 0)`;
        deepCopyRef.current.style.pointerEvents = deepOpacity > 0.15 ? 'auto' : 'none';
      }

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${Math.max(0.04, p).toFixed(3)})`;
      }

      if (depthLabelRef.current) {
        const depthMeters = Math.round(p * 120);
        depthLabelRef.current.textContent =
          p < 0.25 ? `Surface · 0m` : p < 0.55 ? `Waterline · -${depthMeters}m` : `Submerged · -${depthMeters}m`;
      }
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, [route]);

  const handleDiveClick = () => {
    const el = stageRef.current;
    if (!el) return;
    const target = el.offsetTop + Math.max(el.offsetHeight - window.innerHeight + 64, 0) * 0.78;
    window.scrollTo({ top: target, behavior: 'smooth' });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (authTab === 'signin') {
      onEmailSignIn(email, password);
    } else {
      onEmailSignUp(name, email, password);
    }
  };

  const handleQuickJoinSubmit = (e: FormEvent) => {
    e.preventDefault();
    const code = quickCode.trim().toUpperCase();
    if (code === 'GOA2026') {
      onOpenApp();
      return;
    }
    setQuickCodeHint(`Code "${code}" opens after sign-in, or use GOA2026 to open the Goa Weekend Trip ledger.`);
  };

  const switchTab = (next: 'signin' | 'signup') => {
    setAuthTab(next);
    onClearError();
  };

  return (
    <div className="min-h-screen pt-16 bg-[#CFE0F2] text-slate-900 dark:bg-[#050f1e] dark:text-slate-100 flex flex-col">
      {/* Minimal Opaque 3-Zone Fixed Top Bar — App first, Account second priority, extras at bottom */}
      <header className="fixed top-0 inset-x-0 z-50 h-16 border-b border-slate-300/70 dark:border-white/[0.08] bg-[#DCE8F6] dark:bg-[#050c17]">
        <div className="max-w-7xl mx-auto px-6 h-full flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Splitwise Club
          </button>

          <nav className="hidden sm:flex items-center gap-6 text-sm font-medium" aria-label="Primary">
            <button
              type="button"
              onClick={onOpenApp}
              className="py-1 text-slate-800 dark:text-slate-200 hover:text-[#324EEF] dark:hover:text-[#38BDF8] transition-colors whitespace-nowrap shrink-0"
            >
              Trip Ledger
            </button>
            <button
              type="button"
              onClick={() => navigate('/account')}
              aria-current={route === '/account' ? 'page' : undefined}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                route === '/account'
                  ? 'border-[#324EEF] dark:border-[#38BDF8] text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Account
            </button>
          </nav>

          <button
            type="button"
            onClick={onOpenApp}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#324EEF] text-white hover:bg-[#243CD4] transition-colors whitespace-nowrap shrink-0"
          >
            Open App
          </button>
        </div>
      </header>

      {/* Route Views */}
      {route === '/' && (
        <main className="flex-1 flex flex-col">
          {/* 220vh Realistic 3D Glacial Iceberg Scroll-Dive Stage */}
          <div ref={stageRef} className="relative h-[220vh] w-full">
            <div className="sticky top-16 h-[calc(100vh-4rem)] w-full overflow-hidden">
              <IcebergScene
                theme={theme}
                scrollProgressRef={scrollProgressRef}
                className="w-full h-full"
              />

              {/* Smooth bottom & lower-left gradient scrim so typography always reads crisply over sunlit ocean glints */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[52%] z-10 bg-gradient-to-t from-[#030b18]/92 via-[#041122]/45 to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 w-[56%] h-[58%] z-10 bg-[radial-gradient(ellipse_at_bottom_left,rgba(3,11,24,0.72)_0%,rgba(3,11,24,0.28)_50%,transparent_80%)]"
              />

              {/* Top-left depth label & top-right theme toggle */}
              <div className="pointer-events-none absolute top-5 left-6 right-6 z-20 flex items-center justify-between gap-4">
                <span
                  ref={depthLabelRef}
                  className="font-mono text-xs text-slate-800 dark:text-[#7DD3FC] bg-white/85 dark:bg-[#050c17]/80 px-2.5 py-1 rounded-md border border-slate-300/70 dark:border-white/[0.12]"
                >
                  Surface · 0m
                </span>

                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                  className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300/80 dark:border-white/[0.14] bg-white/80 dark:bg-[#060D1A]/80 text-slate-800 dark:text-slate-200 hover:border-[#324EEF] dark:hover:border-[#38BDF8] transition-colors"
                >
                  {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  {theme === 'dark' ? 'Light' : 'Dark'}
                </button>
              </div>

              {/* Phase 1: Above-Water Tip of the Iceberg */}
              <div
                ref={surfaceCopyRef}
                className="absolute inset-x-0 bottom-10 z-20 px-6 max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-6 transition-none text-white"
              >
                <div className="max-w-lg space-y-4 pointer-events-auto">
                  <p className="text-xs font-semibold text-[#A5E4FF]">
                    Goa Weekend Trip · Exact INR Paise
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.85rem] font-extrabold tracking-tight text-white leading-[1.03] [text-wrap:balance]">
                    Exact math.
                    <br />
                    Zero drift.
                  </h1>
                  <p className="text-sm sm:text-base text-slate-200 max-w-md leading-relaxed">
                    Track shared trip expenses, custom splits, and partial settlements in one clear ledger. Move your cursor to turn the ice, or scroll below the waterline.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={onOpenApp}
                      className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-xl bg-[#324EEF] text-white hover:bg-[#243CD4] transition-colors whitespace-nowrap shrink-0"
                    >
                      Open App
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleDiveClick}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl border border-white/25 bg-[#060D1A]/65 text-white hover:border-[#7DD3FC] transition-colors whitespace-nowrap shrink-0"
                    >
                      Dive deeper
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="hidden md:block text-right space-y-1 pointer-events-none">
                  <p className="font-mono text-xs text-[#7DD3FC]">
                    Goa Weekend Trip · GOA2026
                  </p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-white">
                    ₹1,000 ÷ 3 = ₹333.34 · ₹333.33 · ₹333.33
                  </p>
                  <p className="text-[11px] text-slate-300">
                    Move cursor or drag ice to rotate
                  </p>
                </div>
              </div>

              {/* Phase 2: Submerged Glacial Core */}
              <div
                ref={deepCopyRef}
                style={{ opacity: 0 }}
                className="absolute inset-x-0 bottom-10 z-20 px-6 max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-6 transition-none pointer-events-none text-white"
              >
                <div className="max-w-lg space-y-3">
                  <p className="font-mono text-xs text-[#7DD3FC]">
                    90% below the surface
                  </p>
                  <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.06]">
                    Balances are never stored.
                  </h2>
                  <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-md">
                    Every net balance, simplified transfer, and trip category total derives live from the transaction log.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-6 sm:gap-8 text-xs font-mono tabular-nums pointer-events-auto">
                  <div>
                    <p className="text-slate-300">Precision</p>
                    <p className="text-sm font-bold text-white">0 paise drift</p>
                  </div>
                  <div>
                    <p className="text-slate-300">Split modes</p>
                    <p className="text-sm font-bold text-white">4 verified</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => hubRef.current?.scrollIntoView({ behavior: 'smooth' })}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#324EEF] text-white font-sans font-semibold hover:bg-[#243CD4] transition-colors whitespace-nowrap"
                  >
                    Open tracker
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Scroll depth progress hairline */}
              <div className="absolute inset-x-0 bottom-0 h-0.5 bg-white/15 z-30">
                <div
                  ref={progressBarRef}
                  style={{ transform: 'scaleX(0.04)', transformOrigin: 'left center' }}
                  className="h-full w-full bg-[#38BDF8]"
                />
              </div>
            </div>
          </div>

          {/* Bottom Hub: Central Trip Ledger First, Features/Split Lab/Account/Architecture at bottom */}
          <section
            ref={hubRef}
            className="bg-[#F3F4F6] dark:bg-[#060C18] border-t border-slate-300/70 dark:border-white/[0.08] py-14 lg:py-20"
          >
            <div className="max-w-7xl mx-auto px-6 space-y-10">
              {/* Central Featured Action: Open the Trip Ledger */}
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#0B1220] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2 max-w-xl">
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#324EEF] dark:text-[#38BDF8]">
                    <Compass className="w-3.5 h-3.5" />
                    Active Trip Group
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    Goa Weekend Trip
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    4 roommates · 5 recorded entries · ₹16,050.00 spent across villa, scooters, dinner, and airport cab, plus a partial settlement.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <form onSubmit={handleQuickJoinSubmit} className="flex items-center gap-2">
                    <span className="sr-only">Invite code</span>
                    <KeyRound className="w-4 h-4 text-slate-400 hidden sm:block" />
                    <input
                      type="text"
                      maxLength={12}
                      aria-label="Quick invite code"
                      value={quickCode}
                      onChange={(e) => {
                        setQuickCode(e.target.value.toUpperCase());
                        setQuickCodeHint(null);
                      }}
                      placeholder="GOA2026"
                      className="w-28 px-3 py-2.5 text-xs font-mono uppercase rounded-lg border border-slate-300 dark:border-white/[0.14] bg-slate-50 dark:bg-[#060C18] text-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-[#324EEF] text-white hover:bg-[#243CD4] transition-colors whitespace-nowrap"
                    >
                      Open App
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              </div>

              {quickCodeHint && (
                <p className="text-xs text-amber-700 dark:text-amber-400 -mt-6">{quickCodeHint}</p>
              )}

              {/* Secondary Bottom Navigation: Features, Split Lab, Account, Architecture */}
              <div className="space-y-4">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  More details
                </p>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {BOTTOM_SECTIONS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.route}
                        type="button"
                        onClick={() => navigate(item.route)}
                        className="kz-surface group text-left p-5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0B1220] hover:border-[#324EEF] dark:hover:border-[#38BDF8]/60 flex flex-col justify-between gap-5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs text-[#324EEF] dark:text-[#38BDF8]">
                            {item.index}.
                          </span>
                          <Icon className="w-4 h-4 text-slate-400 group-hover:text-[#324EEF] dark:group-hover:text-[#38BDF8] transition-colors" />
                        </div>
                        <div className="space-y-1.5">
                          <h3 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                            {item.title}
                          </h3>
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            {item.subtitle}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#324EEF] dark:text-[#38BDF8]">
                          Open
                          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* Dedicated Sub-Pages */}
      {route !== '/' && (
        <main className="flex-1 bg-[#F3F4F6] dark:bg-[#060C18]">
          <div className="max-w-7xl mx-auto px-6 pt-6 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#324EEF] dark:hover:text-[#38BDF8] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to homepage
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {theme === 'dark' ? 'Light theme' : 'Dark theme'}
            </button>
          </div>

          {route === '/split-lab' && <SplitLabSection onOpenDemo={onOpenApp} />}
          {route === '/features' && <FeaturesSubpage onOpenDemo={onOpenApp} />}
          {route === '/architecture' && <ArchitectureSubpage />}
          {route === '/account' && (
            <section className="max-w-7xl mx-auto px-6 py-10 lg:py-14 grid lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-6 space-y-6">
                <div className="space-y-3">
                  <p className="text-xs font-medium text-[#324EEF] dark:text-[#38BDF8]">
                    Optional · Account &amp; Cloud Sync
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.08] [text-wrap:balance]">
                    Sync across devices when you need it.
                  </h1>
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg">
                    Open the trip ledger immediately with zero signup, or sign in with Google or email to persist groups in Cloud Firestore for all roommates.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onOpenApp}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-[#324EEF] text-white hover:bg-[#243CD4] transition-colors"
                >
                  Open App directly
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="lg:col-span-6 w-full max-w-lg lg:ml-auto">
                <div className="bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-white/[0.1] rounded-2xl p-6 sm:p-8 space-y-6">
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                      {authTab === 'signin' ? 'Sign in to sync' : 'Create a roommate account'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Connect to Cloud Firestore or restore an existing session.
                    </p>
                  </div>

                  <div
                    className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-white/[0.05] rounded-xl"
                    role="tablist"
                    aria-label="Authentication mode"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authTab === 'signin'}
                      onClick={() => switchTab('signin')}
                      className={`py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        authTab === 'signin'
                          ? 'bg-white dark:bg-[#172136] text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Sign in
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authTab === 'signup'}
                      onClick={() => switchTab('signup')}
                      className={`py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        authTab === 'signup'
                          ? 'bg-white dark:bg-[#172136] text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Sign up
                    </button>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 leading-relaxed"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={onGoogleSignIn}
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-white/[0.04] hover:bg-slate-50 dark:hover:bg-white/[0.08] text-sm font-medium text-slate-900 dark:text-white transition-colors disabled:opacity-50"
                  >
                    Continue with Google
                  </button>

                  <div className="relative flex items-center">
                    <div className="flex-1 border-t border-slate-200 dark:border-white/[0.08]" />
                    <span className="px-3 text-xs text-slate-400">or email</span>
                    <div className="flex-1 border-t border-slate-200 dark:border-white/[0.08]" />
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-4">
                    {authTab === 'signup' && (
                      <div className="space-y-1.5">
                        <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Display name
                        </label>
                        <input
                          id="auth-name"
                          type="text"
                          required
                          maxLength={80}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g. Priya Nair"
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#060C18] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/40 focus:border-[#324EEF]"
                        />
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Email address
                      </label>
                      <input
                        id="auth-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#060C18] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/40 focus:border-[#324EEF]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Password
                      </label>
                      <input
                        id="auth-password"
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-[#060C18] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#324EEF]/40 focus:border-[#324EEF]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#324EEF] text-white hover:bg-[#243CD4] text-sm font-semibold transition-colors disabled:opacity-50"
                    >
                      {loading
                        ? 'Please wait...'
                        : authTab === 'signin'
                          ? 'Sign in with email'
                          : 'Create account'}
                    </button>
                  </form>

                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-1 border-t border-slate-200 dark:border-white/[0.08]">
                    Email/Password requires enabling that provider in Firebase Console Authentication. Google Sign-In works immediately.
                  </p>
                </div>
              </div>
            </section>
          )}
        </main>
      )}

      {/* Quiet Footer with secondary sections & architecture tucked at the back */}
      <footer className="border-t border-slate-300/70 dark:border-white/[0.08] bg-[#F3F4F6] dark:bg-[#060C18] py-7">
        <div className="max-w-7xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="font-display font-bold text-slate-900 dark:text-white"
          >
            Splitwise Club
          </button>
          <div className="flex flex-wrap items-center gap-6">
            <button type="button" onClick={onOpenApp} className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Open App
            </button>
            <button type="button" onClick={() => navigate('/features')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Features
            </button>
            <button type="button" onClick={() => navigate('/split-lab')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Split Lab
            </button>
            <button type="button" onClick={() => navigate('/account')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Account
            </button>
            <button type="button" onClick={() => navigate('/architecture')} className="hover:text-slate-900 dark:hover:text-white transition-colors">
              How Data Is Stored
            </button>
          </div>
          <span>Integer INR Paise</span>
        </div>
      </footer>
    </div>
  );
}
