export function ArchitectureDiagram() {
  const boxClass =
    'px-4 py-2 rounded-lg border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#0F172A] text-xs font-mono text-slate-800 dark:text-slate-100 text-center whitespace-nowrap';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0B111E] p-6 sm:p-8 overflow-x-auto">
      <div className="min-w-[420px] flex flex-col items-center">
        {/* Top Row: FirebaseAuth | (empty) | groups */}
        <div className="grid grid-cols-3 w-full max-w-[450px] items-center justify-items-center">
          <div className={boxClass}>FirebaseAuth</div>
          <div />
          <div className={boxClass}>groups</div>
        </div>

        {/* Connector lines: exact column centers at 75, 225, 375 on 450px viewBox */}
        <svg
          className="w-full max-w-[450px] h-11 text-slate-300 dark:text-slate-600"
          viewBox="0 0 450 44"
          fill="none"
          aria-hidden="true"
        >
          {/* FirebaseAuth -> users (straight vertical) */}
          <line x1="75" y1="0" x2="75" y2="39" stroke="currentColor" strokeWidth="1.25" />
          <path d="M71 34L75 41L79 34" stroke="currentColor" strokeWidth="1.25" />

          {/* groups -> members (smooth branch) */}
          <path d="M375 0 C375 24, 225 18, 225 39" stroke="currentColor" strokeWidth="1.25" />
          <path d="M221 34L225 41L229 34" stroke="currentColor" strokeWidth="1.25" />

          {/* groups -> transactions (straight vertical) */}
          <line x1="375" y1="0" x2="375" y2="39" stroke="currentColor" strokeWidth="1.25" />
          <path d="M371 34L375 41L379 34" stroke="currentColor" strokeWidth="1.25" />
        </svg>

        {/* Second Row: users | members | transactions */}
        <div className="grid grid-cols-3 w-full max-w-[450px] items-center justify-items-center">
          <div className={boxClass}>users</div>
          <div className={boxClass}>members</div>
          <div className={boxClass}>transactions</div>
        </div>

        {/* Connector: transactions -> GroupDetailCubit */}
        <svg
          className="w-full max-w-[450px] h-9 text-slate-300 dark:text-slate-600"
          viewBox="0 0 450 36"
          fill="none"
          aria-hidden="true"
        >
          <line x1="375" y1="0" x2="375" y2="31" stroke="currentColor" strokeWidth="1.25" />
          <path d="M371 26L375 33L379 26" stroke="currentColor" strokeWidth="1.25" />
        </svg>

        {/* Third Row: GroupDetailCubit */}
        <div className="grid grid-cols-3 w-full max-w-[450px] items-center justify-items-center">
          <div />
          <div />
          <div className={boxClass}>GroupDetailCubit</div>
        </div>

        {/* Connector: GroupDetailCubit -> BalanceMath */}
        <svg
          className="w-full max-w-[450px] h-9 text-[#324EEF]/60 dark:text-[#38BDF8]/70"
          viewBox="0 0 450 36"
          fill="none"
          aria-hidden="true"
        >
          <line x1="375" y1="0" x2="375" y2="31" stroke="currentColor" strokeWidth="1.25" />
          <path d="M371 26L375 33L379 26" stroke="currentColor" strokeWidth="1.25" />
        </svg>

        {/* Fourth Row: BalanceMath */}
        <div className="grid grid-cols-3 w-full max-w-[450px] items-center justify-items-center">
          <div />
          <div />
          <div className={`${boxClass} border-[#324EEF]/50 dark:border-[#38BDF8]/50 text-[#324EEF] dark:text-[#38BDF8] font-semibold`}>
            BalanceMath
          </div>
        </div>
      </div>
    </div>
  );
}
