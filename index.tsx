import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  PiggyBank,
  Receipt,
  Scale,
  Sparkles,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AXIS_TICK, ChartTip, chartColor, EmptyState, PageHeader, Panel, Pill, ScoreRing, StatCard } from "@/components/fin/ui";
import { Button } from "@/components/ui/button";
import { daysBetween, daysInMonth, formatDate, inr, inrShort, monthKey, monthLabel, pct, shiftMonth } from "@/lib/finance/format";
import { analyze, emiState, lastMonths, summarize } from "@/lib/finance/insights";
import { useFinance } from "@/lib/finance/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — FinLife AI" },
      { name: "description", content: "See your salary, spending, savings and upcoming EMIs at a glance with FinLife AI." },
      { property: "og:title", content: "Dashboard — FinLife AI" },
      { property: "og:description", content: "See your salary, spending, savings and upcoming EMIs at a glance with FinLife AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { state, today, month } = useFinance();
  const a = analyze(state, today);
  const income = a.cur.income;
  const remaining = income - a.cur.expense;

  const trend = lastMonths(month, 6).map((k) => {
    const s = summarize(state.transactions, k);
    return { month: monthLabel(k), Income: s.income, Expenses: s.expense };
  });

  const ranked = Object.entries(a.cur.byCategory)
    .map(([name, value]) => ({ name, value: Number(value ?? 0) }))
    .sort((x, y) => y.value - x.value);
  const donut = ranked.length > 6
    ? [...ranked.slice(0, 5), { name: "Other", value: ranked.slice(5).reduce((s, r) => s + r.value, 0) }]
    : ranked;

  const prevKey = shiftMonth(month, -1);
  const todayDay = Number(today.slice(8, 10));
  const days = Math.max(daysInMonth(month), daysInMonth(prevKey));
  const daily = (key: string) => {
    const out = new Array<number>(days + 1).fill(0);
    for (const t of state.transactions) {
      if (t.type !== "expense" || monthKey(t.date) !== key) continue;
      const d = Number(t.date.slice(8, 10));
      out[d] = (out[d] ?? 0) + t.amount;
    }
    return out;
  };
  const curDaily = daily(month);
  const prevDaily = daily(prevKey);
  let c = 0;
  let p = 0;
  const pace = Array.from({ length: days }, (_, i) => {
    const d = i + 1;
    c += curDaily[d] ?? 0;
    p += prevDaily[d] ?? 0;
    return { day: String(d), "This month": d <= todayDay ? c : null, "Last month": p };
  });

  const upcoming = state.emis
    .filter((e) => e.status === "pending")
    .sort((x, y) => x.dueDate.localeCompare(y.dueDate));
  const recent = [...state.transactions].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 7);
  const topInsight = a.insights[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const change = a.prev.expense > 0 ? Math.round(((a.cur.expense - a.prev.expense) / a.prev.expense) * 100) : 0;

  return (
    <div>
      <PageHeader
        title={`${greeting}${state.profile.name ? `, ${state.profile.name}` : ""}`}
        description={`Here's where your money stands for ${monthLabel(month, true)}.`}
      >
        <Button asChild variant="outline" className="rounded-xl">
          <Link to="/reports">View reports</Link>
        </Button>
        <Button asChild className="rounded-xl">
          <Link to="/ai-analyst">
            <Sparkles className="size-4" /> Ask the analyst
          </Link>
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total monthly salary" value={inr(state.profile.salary)} hint={income > state.profile.salary ? `+ ${inr(income - state.profile.salary)} other income` : "Credited on the 1st"} icon={Wallet} tone="navy" />
        <StatCard
          label="Total monthly expenses"
          value={inr(a.cur.expense)}
          hint={a.prev.expense > 0 ? `${change >= 0 ? "▲" : "▼"} ${Math.abs(change)}% vs ${monthLabel(prevKey)}` : "No data for last month"}
          icon={Receipt}
          tone="danger"
        />
        <StatCard label="Remaining balance" value={inr(remaining)} hint={`${pct(Math.max(0, remaining), income)}% of income left`} icon={Scale} tone="primary" />
        <StatCard label="Total savings" value={inr(a.totalSavings)} hint={`Across ${state.goals.length} savings goals`} icon={PiggyBank} tone="info" />
        <StatCard label="Upcoming EMI payments" value={inr(a.pendingEmi)} hint={`${a.pendingEmiCount} payment${a.pendingEmiCount === 1 ? "" : "s"} still due`} icon={CalendarClock} tone="warning" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Income vs expenses" description="Last 6 months" className="xl:col-span-2">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend} barGap={6}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="month" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={inrShort} width={52} />
                <Tooltip content={<ChartTip />} cursor={{ fill: "var(--muted)", opacity: 0.6 }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Income" fill="var(--chart-1)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="Expenses" fill="var(--chart-2)" radius={[6, 6, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Where your money went" description={monthLabel(month, true)}>
          {donut.length === 0 ? (
            <EmptyState icon={Receipt} title="No expenses yet" text="Add a transaction to see your category breakdown." />
          ) : (
            <>
              <div className="relative h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={donut} dataKey="value" nameKey="name" innerRadius={58} outerRadius={86} paddingAngle={2} stroke="none">
                      {donut.map((d, i) => (
                        <Cell key={d.name} fill={chartColor(i)} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                  <div>
                    <p className="text-xs text-muted-foreground">Spent</p>
                    <p className="text-lg font-bold tabular-nums">{inrShort(a.cur.expense)}</p>
                  </div>
                </div>
              </div>
              <ul className="mt-3 space-y-2">
                {donut.map((d, i) => (
                  <li key={d.name} className="flex items-center gap-2 text-sm">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: chartColor(i) }} />
                    <span className="min-w-0 flex-1 truncate">{d.name}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{pct(d.value, a.cur.expense)}%</span>
                    <span className="w-20 text-right font-semibold tabular-nums">{inr(d.value)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Monthly spending overview" description="Running total this month compared with last month" className="xl:col-span-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={pace}>
                <defs>
                  <linearGradient id="paceFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="day" tick={AXIS_TICK} axisLine={false} tickLine={false} interval={4} />
                <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={inrShort} width={52} />
                <Tooltip content={<ChartTip labelPrefix="Day " />} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="Last month" stroke="var(--chart-8)" strokeWidth={2} strokeDasharray="5 5" fill="none" dot={false} />
                <Area type="monotone" dataKey="This month" stroke="var(--chart-1)" strokeWidth={2.5} fill="url(#paceFill)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <section className="animate-rise bg-navy-gradient rounded-2xl p-6 text-navy-foreground shadow-lift">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="size-4" aria-hidden /> Financial health
          </p>
          <div className="mt-4 flex items-center gap-5">
            <ScoreRing score={a.score} size={120} />
            <div className="min-w-0">
              <p className="text-xl font-bold">{a.scoreLabel}</p>
              <p className="mt-1 text-sm opacity-80">
                You could free up about {inr(a.potentialSaving)} a month with small changes.
              </p>
            </div>
          </div>
          {topInsight ? (
            <div className="mt-5 rounded-xl bg-navy-foreground/10 p-4">
              <p className="text-sm font-semibold">{topInsight.title}</p>
              <p className="mt-1 text-sm leading-relaxed opacity-85">{topInsight.message}</p>
            </div>
          ) : null}
          <Link to="/ai-analyst" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline">
            See all recommendations <ArrowRight className="size-4" aria-hidden />
          </Link>
        </section>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel
          title="Recent transactions"
          className="xl:col-span-2"
          action={
            <Link to="/expenses" className="text-sm font-semibold text-primary hover:underline">
              View all
            </Link>
          }
        >
          {recent.length === 0 ? (
            <EmptyState icon={Receipt} title="Nothing recorded yet" text="Use “Add transaction” at the top to get started." />
          ) : (
            <ul className="divide-y">
              {recent.map((t) => (
                <li key={t.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3">
                  <span className={cn("grid size-9 place-items-center rounded-xl", t.type === "income" ? "bg-success/12 text-success" : "bg-muted text-muted-foreground")}>
                    {t.type === "income" ? <ArrowDownLeft className="size-4" aria-hidden /> : <ArrowUpRight className="size-4" aria-hidden />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{t.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {t.category} · {formatDate(t.date)} · {t.method}
                    </span>
                  </span>
                  <span className={cn("text-sm font-semibold tabular-nums", t.type === "income" && "text-success")}>
                    {t.type === "income" ? "+" : "−"}
                    {inr(t.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Upcoming EMIs"
          action={
            <Link to="/emi-bills" className="text-sm font-semibold text-primary hover:underline">
              Manage
            </Link>
          }
        >
          {upcoming.length === 0 ? (
            <EmptyState icon={CalendarClock} title="All paid" text="No EMI payments are pending right now." />
          ) : (
            <ul className="space-y-3">
              {upcoming.map((e) => {
                const d = daysBetween(today, e.dueDate);
                const overdue = emiState(e, today) === "overdue";
                return (
                  <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{e.name}</span>
                      <span className="block text-xs text-muted-foreground">Due {formatDate(e.dueDate)}</span>
                    </span>
                    <span className="text-right">
                      <span className="block text-sm font-bold tabular-nums">{inr(e.monthlyAmount)}</span>
                      <Pill tone={overdue ? "danger" : d <= 7 ? "warning" : "muted"}>
                        {overdue ? `${-d}d overdue` : d === 0 ? "Due today" : `In ${d} days`}
                      </Pill>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
