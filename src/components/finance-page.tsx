import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  TrendingDown,
  TrendingUp,
  Landmark,
  ListOrdered,
  AlertTriangle,
  Loader2,
  Link2,
  PieChart,
  ArrowDownRight,
  ArrowUpRight,
  ArrowLeftRight,
  Search,
  Eye,
  EyeOff,
} from "lucide-react";
import { type AccentColor } from "../theme";
import { connectFinance } from "../financeFirebase";
import {
  computeBalances,
  formatCents,
  setTransactionExcluded,
  useFinance,
  type FinanceTransaction,
} from "../hooks/useFinanceData";

const accentClasses: Record<
  AccentColor,
  {
    text: string;
    bg: string;
    bar: string;
    barMuted: string;
    badge: string;
    pill: string;
  }
> = {
  blue: {
    text: "text-blue-400",
    bg: "bg-blue-500/10",
    bar: "bg-blue-400",
    barMuted: "bg-blue-400/40",
    badge: "bg-blue-500/20 text-blue-200",
    pill: "bg-blue-500/80 shadow-[0_0_18px_rgba(59,130,246,0.45)]",
  },
  green: {
    text: "text-emerald-400",
    bg: "bg-emerald-500/10",
    bar: "bg-emerald-400",
    barMuted: "bg-emerald-400/40",
    badge: "bg-emerald-500/20 text-emerald-200",
    pill: "bg-emerald-500/80 shadow-[0_0_18px_rgba(16,185,129,0.45)]",
  },
  purple: {
    text: "text-violet-400",
    bg: "bg-violet-500/10",
    bar: "bg-violet-400",
    barMuted: "bg-violet-400/40",
    badge: "bg-violet-500/20 text-violet-200",
    pill: "bg-violet-500/80 shadow-[0_0_18px_rgba(139,92,246,0.45)]",
  },
  orange: {
    text: "text-amber-400",
    bg: "bg-amber-500/10",
    bar: "bg-amber-400",
    barMuted: "bg-amber-400/40",
    badge: "bg-amber-500/20 text-amber-200",
    pill: "bg-amber-500/80 shadow-[0_0_18px_rgba(245,158,11,0.45)]",
  },
  pink: {
    text: "text-rose-400",
    bg: "bg-rose-500/10",
    bar: "bg-rose-400",
    barMuted: "bg-rose-400/40",
    badge: "bg-rose-500/20 text-rose-200",
    pill: "bg-rose-500/80 shadow-[0_0_18px_rgba(244,63,94,0.45)]",
  },
  red: {
    text: "text-red-400",
    bg: "bg-red-500/10",
    bar: "bg-red-400",
    barMuted: "bg-red-400/40",
    badge: "bg-red-500/20 text-red-200",
    pill: "bg-red-500/80 shadow-[0_0_18px_rgba(239,68,68,0.45)]",
  },
};

const card = "glass-panel p-5";

const CardTitle = ({ title, sub }: { title: string; sub?: string }) => (
  <div className="mb-4 flex items-baseline justify-between gap-3">
    <h2 className="text-sm font-semibold text-white">{title}</h2>
    {sub && (
      <span className="text-[10px] uppercase tracking-wider text-gray-500">
        {sub}
      </span>
    )}
  </div>
);

const StatTile = ({
  icon: Icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: typeof Landmark;
  label: string;
  value: string;
  sub?: React.ReactNode;
  accent: (typeof accentClasses)[AccentColor];
}) => (
  <div className={`${card} min-w-0`}>
    <div className={`mb-4 inline-flex rounded-lg p-2 ${accent.bg}`}>
      <Icon size={16} className={accent.text} />
    </div>
    <p className="truncate text-2xl font-bold tabular-nums text-white">
      {value}
    </p>
    <p className="mt-1 text-xs font-medium text-gray-300">{label}</p>
    {sub && <div className="mt-0.5 text-[11px] text-gray-500">{sub}</div>}
  </div>
);

// --- Monthly spend: one series, so one hue; the current month is the
// emphasised bar and the only one with a direct value label. ---
const MonthlySpendChart = ({
  months,
  accent,
}: {
  months: { label: string; long: string; cents: number; count: number }[];
  accent: (typeof accentClasses)[AccentColor];
}) => {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...months.map((m) => m.cents));
  // Round the axis top up to a tidy step.
  const step = 10 ** Math.max(0, Math.floor(Math.log10(max / 100)));
  const top = Math.ceil(max / 100 / step) * step * 100;
  const ticks = [top, top / 2, 0];
  const last = months.length - 1;

  return (
    <div className="flex h-56 gap-3">
      <div className="flex flex-col justify-between pb-6 text-right text-[10px] tabular-nums text-gray-500">
        {ticks.map((t) => (
          <span key={t}>{formatCents(t).replace(/\.00$/, "")}</span>
        ))}
      </div>
      <div className="relative flex-1">
        <div className="absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
          {ticks.map((t) => (
            <div key={t} className="h-px bg-white/[0.06]" />
          ))}
        </div>
        <div className="absolute inset-x-0 top-0 bottom-6 flex items-end gap-[2px]">
          {months.map((m, i) => {
            const pct = (m.cents / top) * 100;
            return (
              <div
                key={m.long}
                className="relative flex h-full flex-1 items-end justify-center"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
              >
                {i === last && m.cents > 0 && hover === null && (
                  <span
                    className="absolute text-[10px] font-semibold tabular-nums text-white"
                    style={{ bottom: `calc(${pct}% + 6px)` }}
                  >
                    {formatCents(m.cents)}
                  </span>
                )}
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${pct}%` }}
                  transition={{
                    duration: 0.6,
                    delay: i * 0.05,
                    ease: "easeOut",
                  }}
                  className={`w-full max-w-[44px] rounded-t-[4px] transition-opacity ${
                    i === last ? accent.bar : accent.barMuted
                  } ${hover !== null && hover !== i ? "opacity-50" : ""}`}
                />
                {hover === i && (
                  <div
                    className="pointer-events-none absolute z-10 -translate-y-2 whitespace-nowrap rounded-lg border border-white/10 bg-gray-950/95 px-2.5 py-1.5 text-[11px] shadow-xl"
                    style={{ bottom: `${pct}%` }}
                  >
                    <p className="font-semibold text-white">{m.long}</p>
                    <p className="tabular-nums text-gray-300">
                      {formatCents(m.cents)} · {m.count} expense
                      {m.count === 1 ? "" : "s"}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="absolute inset-x-0 bottom-0 flex h-5 gap-[2px]">
          {months.map((m, i) => (
            <span
              key={m.long}
              className={`flex-1 text-center text-[10px] ${
                i === last ? "text-gray-200" : "text-gray-500"
              }`}
            >
              {m.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

// Fixed colours by kind: income green, expense red, transfer orange.
const kindColor = {
  income: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  expense: "text-red-400 bg-red-500/10 border-red-500/20",
  transfer: "text-orange-400 bg-orange-500/10 border-orange-500/20",
} as const;

const kindIcon = {
  expense: ArrowDownRight,
  income: ArrowUpRight,
  transfer: ArrowLeftRight,
} as const;

const TransactionRow = ({
  t,
  accountName,
  excluded,
  pending,
  onToggle,
}: {
  t: FinanceTransaction;
  accountName: (id: string | null) => string;
  excluded: boolean;
  pending: boolean;
  onToggle: () => void;
}) => {
  const Icon = kindIcon[t.kind];
  const sign = t.kind === "expense" ? "−" : t.kind === "income" ? "+" : "";
  // Transfers never count towards income or spending, so there's nothing
  // to hide them from.
  const canToggle = t.kind !== "transfer";
  return (
    <li
      className={`group flex items-center gap-3 py-2.5 transition-opacity ${
        excluded ? "opacity-50" : ""
      }`}
    >
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${kindColor[t.kind]}`}
        title={t.kind[0].toUpperCase() + t.kind.slice(1)}
      >
        <Icon size={15} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm text-white">
          <span className="truncate">{t.note || t.category}</span>
          {excluded && (
            <span className="shrink-0 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-gray-400">
              Not counted
            </span>
          )}
        </p>
        <p className="truncate text-[11px] text-gray-500">
          {t.kind === "transfer"
            ? `${accountName(t.accountId)} → ${accountName(t.targetId)}`
            : `${t.category} · ${accountName(t.accountId)}`}
        </p>
      </div>
      <div className="text-right">
        <p
          className={`text-sm font-semibold tabular-nums text-white ${
            excluded ? "line-through decoration-white/40" : ""
          }`}
        >
          {sign}
          {formatCents(t.amountCents)}
        </p>
        <p className="text-[11px] text-gray-500">
          {t.date.toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
          })}
        </p>
      </div>
      <div className="w-8 shrink-0">
        {canToggle && (
          <button
            onClick={onToggle}
            disabled={pending}
            title={
              excluded
                ? "Count this in totals again"
                : "Hide from totals (e.g. not real income)"
            }
            className="rounded-lg p-1.5 text-gray-400 transition-opacity hover:bg-white/10 hover:text-white lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100 disabled:opacity-40"
          >
            {pending ? (
              <Loader2 size={15} className="animate-spin" />
            ) : excluded ? (
              <Eye size={15} />
            ) : (
              <EyeOff size={15} />
            )}
          </button>
        )}
      </div>
    </li>
  );
};

// --- The full Finance view shown in the main area. ---
export const FinancePage = ({
  accentColor,
  greeting,
  firstName,
}: {
  accentColor: AccentColor;
  greeting: string;
  firstName?: string;
}) => {
  const finance = useFinance();
  const c = accentClasses[accentColor];
  const s = finance.summary;

  const derived = useMemo(() => {
    const { accounts, transactions, countedTransactions } = finance;
    const now = new Date();

    const months = Array.from({ length: 6 }, (_, k) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + k, 1);
      return {
        start: d,
        end: new Date(d.getFullYear(), d.getMonth() + 1, 1),
        label: d.toLocaleDateString("en-GB", { month: "short" }),
        long: d.toLocaleDateString("en-GB", { month: "long", year: "numeric" }),
        cents: 0,
        count: 0,
      };
    });
    const monthStart = months[5].start;
    const byCategory = new Map<string, number>();
    for (const t of countedTransactions) {
      if (t.kind !== "expense") continue;
      const m = months.find((x) => t.date >= x.start && t.date < x.end);
      if (m) {
        m.cents += t.amountCents;
        m.count += 1;
      }
      if (t.date >= monthStart)
        byCategory.set(
          t.category,
          (byCategory.get(t.category) ?? 0) + t.amountCents,
        );
    }

    // Top 6 categories; the rest fold into "Other".
    const sorted = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
    const categories = sorted
      .slice(0, 6)
      .map(([category, cents]) => ({ category, cents }));
    const rest = sorted.slice(6).reduce((sum, [, cents]) => sum + cents, 0);
    if (rest > 0) categories.push({ category: "Other", cents: rest });

    const balances = computeBalances(accounts, transactions);
    const activeAccounts = accounts
      .filter((a) => !a.archived)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map((a) => ({ ...a, balance: balances.get(a.id) ?? 0 }));

    const names = new Map(accounts.map((a) => [a.id, a.name]));
    return {
      months,
      categories,
      activeAccounts,
      accountName: (id: string | null) => (id && names.get(id)) || "Unknown",
    };
  }, [finance]);

  // Transaction list: searchable, filterable by kind and by "not counted",
  // and paged.
  const [kindFilter, setKindFilter] = useState<
    "all" | FinanceTransaction["kind"]
  >("all");
  const [hiddenOnly, setHiddenOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [shownCount, setShownCount] = useState(8);
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());
  const [toggleError, setToggleError] = useState<string | null>(null);

  const needle = search.trim().toLowerCase();
  const listed = finance.transactions.filter((t) => {
    if (kindFilter !== "all" && t.kind !== kindFilter) return false;
    if (hiddenOnly && !finance.excludedIds.has(t.id)) return false;
    if (!needle) return true;
    // Match note, category, account names, amount and date as shown.
    const haystack = [
      t.note,
      t.category,
      derived.accountName(t.accountId),
      t.targetId ? derived.accountName(t.targetId) : "",
      formatCents(t.amountCents),
      (t.amountCents / 100).toFixed(2),
      t.date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });
  const resetPaging = () => setShownCount(8);
  const visibleRows = listed.slice(0, shownCount);

  const toggleExcluded = async (id: string) => {
    setToggleError(null);
    setPendingIds((p) => new Set(p).add(id));
    try {
      await setTransactionExcluded(id, !finance.excludedIds.has(id));
    } catch (err) {
      console.warn("Couldn't update hidden transaction", err);
      setToggleError("Couldn't save that change. See the console.");
    } finally {
      setPendingIds((p) => {
        const next = new Set(p);
        next.delete(id);
        return next;
      });
    }
  };

  const delta = s ? s.monthSpendCents - s.lastMonthSpendCents : 0;
  const net = s ? s.monthIncomeCents - s.monthSpendCents : 0;
  const catMax = derived.categories[0]?.cents ?? 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto w-full max-w-6xl space-y-4 pb-8"
    >
      {/* Header: the greeting moves here, small, instead of the hero. */}
      <header className="flex flex-wrap items-end justify-between gap-3 pt-1">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white drop-shadow-xl">
            {greeting}
            {firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="mt-1 text-sm text-gray-300">
            Finance overview{s ? ` · ${s.monthLabel}` : ""}
          </p>
        </div>
        {finance.loading && (
          <span className="flex items-center gap-2 text-xs text-gray-400">
            <Loader2 size={14} className="animate-spin" /> Syncing
          </span>
        )}
      </header>

      {finance.needsConnect ? (
        <div
          className={`${card} flex flex-col items-center gap-3 py-12 text-center`}
        >
          <Link2 size={28} className={c.text} />
          <p className="text-sm text-gray-300">
            Connect your finance app to see this page.
          </p>
          <button
            onClick={() => connectFinance().catch((e) => console.warn(e))}
            className="rounded-xl bg-white/90 px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-white"
          >
            Connect finance
          </button>
        </div>
      ) : finance.error ? (
        <div
          className={`${card} flex items-center justify-center gap-2 py-12 text-sm text-red-300/80`}
        >
          <AlertTriangle size={16} /> {finance.error}
        </div>
      ) : !s ? (
        <div
          className={`${card} flex items-center justify-center py-16 text-gray-400`}
        >
          <Loader2 size={20} className="animate-spin" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile
              icon={TrendingDown}
              label="Spent this month"
              value={formatCents(s.monthSpendCents)}
              accent={c}
              sub={
                s.lastMonthSpendCents > 0 ? (
                  <span
                    className="inline-flex items-center gap-1"
                    title="Compared with all of last month"
                  >
                    {delta > 0 ? (
                      <TrendingUp size={11} />
                    ) : (
                      <TrendingDown size={11} />
                    )}
                    {formatCents(Math.abs(delta))} {delta > 0 ? "more" : "less"}{" "}
                    than last month
                  </span>
                ) : (
                  "No spending last month"
                )
              }
            />
            <StatTile
              icon={ListOrdered}
              label="Expenses"
              value={String(s.monthExpenseCount)}
              sub="transactions this month"
              accent={c}
            />
            <StatTile
              icon={TrendingUp}
              label="Income"
              value={formatCents(s.monthIncomeCents)}
              sub={`Net ${net < 0 ? "−" : "+"}${formatCents(Math.abs(net))} this month`}
              accent={c}
            />
            <StatTile
              icon={Landmark}
              label="Balance"
              value={formatCents(s.netBalanceCents)}
              sub={`${s.activeAccountCount} active account${s.activeAccountCount === 1 ? "" : "s"}`}
              accent={c}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <section className={`${card} lg:col-span-2`}>
              <CardTitle title="Monthly spending" sub="Last 6 months" />
              <MonthlySpendChart months={derived.months} accent={c} />
            </section>
            <section className={card}>
              <CardTitle title="By category" sub={s.monthLabel} />
              {derived.categories.length === 0 ? (
                <p className="py-10 text-center text-sm italic text-gray-500">
                  No expenses yet this month.
                </p>
              ) : (
                <ul className="space-y-3">
                  {derived.categories.map(({ category, cents }) => (
                    <li
                      key={category}
                      title={`${category}: ${formatCents(cents)}`}
                    >
                      <div className="flex justify-between text-xs">
                        <span className="truncate text-gray-300">
                          {category}
                        </span>
                        <span className="tabular-nums text-gray-400">
                          {formatCents(cents)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-white/5">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{
                            width: `${catMax ? (cents / catMax) * 100 : 0}%`,
                          }}
                          transition={{ duration: 0.6, ease: "easeOut" }}
                          className={`h-1.5 rounded-full ${c.bar}`}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <section className={`${card} lg:col-span-2`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-white">
                  Transactions
                  <span className="ml-2 text-[11px] font-normal text-gray-500">
                    {listed.length}
                  </span>
                </h2>
                <label className="relative w-full sm:w-56">
                  <Search
                    size={13}
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      resetPaging();
                    }}
                    placeholder="Search note, category, amount…"
                    className="w-full rounded-lg border border-white/10 bg-black/20 py-1.5 pl-8 pr-2 text-xs text-white placeholder:text-gray-500 focus:border-white/25 focus:outline-none"
                  />
                </label>
              </div>
              <div className="mb-4 flex flex-wrap items-center gap-2 text-[11px]">
                <div className="flex rounded-lg border border-white/10 bg-black/20 p-0.5">
                  {(["all", "income", "expense", "transfer"] as const).map(
                    (k) => (
                      <button
                        key={k}
                        onClick={() => {
                          setKindFilter(k);
                          resetPaging();
                        }}
                        className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 capitalize transition-colors ${
                          kindFilter === k
                            ? "bg-white/10 text-white"
                            : "text-gray-400 hover:text-white"
                        }`}
                      >
                        {k !== "all" && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              k === "income"
                                ? "bg-emerald-400"
                                : k === "expense"
                                  ? "bg-red-400"
                                  : "bg-orange-400"
                            }`}
                          />
                        )}
                        {k}
                      </button>
                    ),
                  )}
                </div>
                <button
                  onClick={() => {
                    setHiddenOnly((v) => !v);
                    resetPaging();
                  }}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 transition-colors ${
                    hiddenOnly
                      ? "border-white/25 bg-white/10 text-white"
                      : "border-white/10 bg-black/20 text-gray-400 hover:text-white"
                  }`}
                >
                  <EyeOff size={12} />
                  Not counted ({finance.excludedIds.size})
                </button>
              </div>
              {toggleError && (
                <p className="mb-2 flex items-center gap-2 text-xs text-red-300/80">
                  <AlertTriangle size={13} /> {toggleError}
                </p>
              )}
              {visibleRows.length === 0 ? (
                <p className="py-10 text-center text-sm italic text-gray-500">
                  {needle || kindFilter !== "all"
                    ? "No transactions match."
                    : hiddenOnly
                      ? "Nothing hidden. Hover a transaction and click the eye to leave it out of the totals."
                      : "No transactions yet."}
                </p>
              ) : (
                <>
                  <ul className="divide-y divide-white/5">
                    {visibleRows.map((t) => (
                      <TransactionRow
                        key={t.id}
                        t={t}
                        accountName={derived.accountName}
                        excluded={finance.excludedIds.has(t.id)}
                        pending={pendingIds.has(t.id)}
                        onToggle={() => toggleExcluded(t.id)}
                      />
                    ))}
                  </ul>
                  {listed.length > shownCount && (
                    <button
                      onClick={() => setShownCount((n) => n + 20)}
                      className="mt-3 w-full rounded-xl border border-white/10 bg-white/5 py-2 text-xs text-gray-300 hover:bg-white/10 hover:text-white"
                    >
                      Show more ({listed.length - shownCount} left)
                    </button>
                  )}
                </>
              )}
            </section>
            <section className={card}>
              <CardTitle
                title="Accounts"
                sub={`${derived.activeAccounts.length} active`}
              />
              <ul className="space-y-2">
                {derived.activeAccounts.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/5 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm text-white">{a.name}</p>
                      <p className="text-[11px] text-gray-500">{a.type}</p>
                    </div>
                    <p className="text-sm font-semibold tabular-nums text-white">
                      {formatCents(a.balance)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </motion.div>
  );
};

// --- Sidebar Finance section. Rendered only through the sidebar's
// financeSlot (signed in); shows nothing financial until data is ready. ---
export const FinanceNav = ({
  accentColor,
  collapsed = false,
  active,
  onOpen,
}: {
  accentColor: AccentColor;
  collapsed?: boolean;
  active: boolean;
  onOpen: () => void;
}) => {
  const finance = useFinance();
  const c = accentClasses[accentColor];
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const item = `group flex w-full items-center rounded-xl py-2 text-sm transition-colors ${
    collapsed ? "justify-center" : "gap-3 px-3"
  }`;

  if (finance.needsConnect) {
    const connect = async () => {
      setConnecting(true);
      setConnectError(null);
      try {
        await connectFinance();
      } catch (err) {
        console.warn("Finance connect failed", err);
        const code = (err as { code?: string }).code ?? "";
        setConnectError(
          code === "auth/unauthorized-domain"
            ? "Add this domain in the finance project's Auth settings"
            : code === "auth/popup-closed-by-user"
              ? null
              : "Couldn't connect, see console",
        );
      } finally {
        setConnecting(false);
      }
    };
    return (
      <div>
        <button
          onClick={connect}
          disabled={connecting}
          title={collapsed ? "Connect finance app" : undefined}
          className={`${item} text-white/70 hover:bg-white/10 hover:text-white`}
        >
          {connecting ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Link2 size={16} className={c.text} />
          )}
          {!collapsed && (
            <span className="flex-1 text-left">Connect finance</span>
          )}
        </button>
        {connectError && !collapsed && (
          <p className="px-3 pt-1 text-[11px] text-red-300/80">
            {connectError}
          </p>
        )}
      </div>
    );
  }

  if (!finance.ready) return null;

  if (finance.error) {
    return (
      <p
        className={`flex items-center gap-2 py-2 text-xs text-red-300/70 ${collapsed ? "justify-center" : "px-3"}`}
        title={finance.error}
      >
        <AlertTriangle size={14} />
        {!collapsed && finance.error}
      </p>
    );
  }

  return (
    <button
      onClick={onOpen}
      title={collapsed ? "Finance" : undefined}
      className={`${item} ${
        active
          ? `${c.pill} font-medium text-white`
          : "text-white/85 hover:bg-white/10"
      }`}
    >
      <PieChart size={16} className={active ? "" : c.text} />
      {!collapsed && <span className="flex-1 truncate text-left">Finance</span>}
    </button>
  );
};
