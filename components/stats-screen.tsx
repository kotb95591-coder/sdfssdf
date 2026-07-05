'use client'

import {
  getAiBusinessSummary,
  getBusinessStats,
  type BusinessStats,
  type StatsPeriod,
} from '@/app/actions/stats'
import { NvidiaIcon } from '@/components/nvidia-icon'
import { Button } from '@/components/ui/button'
import { ChevronLeft, MessageSquare, TrendingUp, Wallet } from 'lucide-react'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const STATUS_COLORS: Record<string, string> = {
  completed: 'var(--success)',
  inProgress: 'var(--chart-1)',
  new: 'var(--chart-2)',
  failed: 'var(--destructive)',
}

const PERIODS: { key: StatsPeriod; label: string }[] = [
  { key: 'all', label: 'Всё время' },
  { key: 'month', label: 'Месяц' },
  { key: 'week', label: 'Неделя' },
]

const ACTIVITY_TITLE: Record<StatsPeriod, string> = {
  all: 'Активность по месяцам',
  month: 'Активность за 30 дней',
  week: 'Активность за 7 дней',
}

function formatMoney(n: number) {
  return new Intl.NumberFormat('ru-RU').format(n) + ' ₽'
}

const tooltipStyle = {
  background: 'var(--popover)',
  border: '1px solid var(--border)',
  borderRadius: 12,
  color: 'var(--foreground)',
  fontSize: 13,
}

export function StatsScreen({ initialStats }: { initialStats: BusinessStats }) {
  const [stats, setStats] = useState(initialStats)
  const [period, setPeriod] = useState<StatsPeriod>(initialStats.period)
  const [loadingStats, startStats] = useTransition()

  const [summary, setSummary] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const switchPeriod = (p: StatsPeriod) => {
    if (p === period) return
    setPeriod(p)
    setSummary(null)
    setError(null)
    startStats(async () => {
      setStats(await getBusinessStats(p))
    })
  }

  const handleSummary = () => {
    setError(null)
    startTransition(async () => {
      const res = await getAiBusinessSummary(period)
      if (res.summary) setSummary(res.summary)
      else setError(res.error ?? 'Ошибка')
    })
  }

  const cards = [
    { label: 'Выполнено', value: stats.completed, tone: 'text-success' },
    { label: 'В работе', value: stats.inProgress, tone: 'text-chart-1' },
    { label: 'Новые', value: stats.newLeads, tone: 'text-chart-2' },
    { label: 'Сорвалось', value: stats.failed, tone: 'text-destructive' },
  ]

  const aiShare =
    stats.totalMessages > 0
      ? Math.round((stats.aiMessages / stats.totalMessages) * 100)
      : 0

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-lg flex-col bg-background lg:max-w-4xl">
      <header className="flex items-center gap-3 px-4 py-4">
        <Button
          variant="secondary"
          size="icon"
          aria-label="Назад"
          nativeButton={false}
          className="rounded-full"
          render={<Link href="/" />}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <h1 className="text-lg font-bold">Статистика бизнеса</h1>
      </header>

      {/* Переключатель периода */}
      <div className="px-4 pb-4">
        <div
          role="tablist"
          aria-label="Период статистики"
          className="flex rounded-full bg-card p-1"
        >
          {PERIODS.map((p) => (
            <button
              key={p.key}
              type="button"
              role="tab"
              aria-selected={period === p.key}
              onClick={() => switchPeriod(p.key)}
              className={`flex-1 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                period === p.key
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div
        className={`flex flex-col gap-4 px-4 pb-8 transition-opacity lg:grid lg:grid-cols-2 ${loadingStats ? 'opacity-50' : ''}`}
      >
        {/* Выручка */}
        <section
          aria-label="Выручка"
          className="flex flex-col gap-5 rounded-2xl bg-card p-5 lg:col-span-2"
        >
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-muted-foreground">
              Выручка с выполненных заказов
            </span>
            <span className="text-4xl font-bold tracking-tight text-success">
              {formatMoney(stats.revenue)}
            </span>
            <span className="text-xs text-muted-foreground">
              Потенциально в воронке ещё{' '}
              <span className="font-semibold text-foreground">
                {formatMoney(stats.potentialRevenue)}
              </span>
            </span>
          </div>

          {/* Ключевые метрики */}
          <div className="grid grid-cols-3 gap-2">
            <div className="flex flex-col items-center gap-1.5 rounded-xl bg-secondary px-2 py-3.5 text-center">
              <Wallet
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="text-sm font-bold leading-none">
                {formatMoney(stats.avgCheck)}
              </span>
              <span className="text-[11px] leading-none text-muted-foreground">
                Средний чек
              </span>
            </div>
            <div className="flex flex-col items-center gap-1.5 rounded-xl bg-secondary px-2 py-3.5 text-center">
              <TrendingUp
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="text-sm font-bold leading-none">
                {stats.conversionRate}%
              </span>
              <span className="text-[11px] leading-none text-muted-foreground">
                Конверсия
              </span>
            </div>
            <div className="flex flex-col items-center gap-1.5 rounded-xl bg-secondary px-2 py-3.5 text-center">
              <MessageSquare
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="text-sm font-bold leading-none">
                {stats.totalMessages}
              </span>
              <span className="text-[11px] leading-none text-muted-foreground">
                Сообщений
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {cards.map((c) => (
              <div
                key={c.label}
                className="flex items-center gap-2.5 rounded-xl bg-secondary px-3.5 py-3"
              >
                <span className={`text-2xl font-bold ${c.tone}`}>{c.value}</span>
                <span className="text-xs leading-tight text-muted-foreground">
                  {c.label}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Заказы по статусам */}
        <section
          aria-label="Заказы по статусам"
          className="flex flex-col gap-3 rounded-2xl bg-card p-5"
        >
          <h2 className="text-sm font-bold">Заказы по статусам</h2>
          {stats.byStatus.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Нет заказов за этот период
            </p>
          ) : (
            <div className="relative h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.byStatus}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="62%"
                    outerRadius="88%"
                    paddingAngle={3}
                    strokeWidth={0}
                    cornerRadius={6}
                  >
                    {stats.byStatus.map((s) => (
                      <Cell key={s.key} fill={STATUS_COLORS[s.key]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
              {/* Центр доната: всего заказов */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold">{stats.totalLeads}</span>
                <span className="text-[11px] text-muted-foreground">
                  заказов
                </span>
              </div>
            </div>
          )}
          <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
            {stats.byStatus.map((s) => (
              <li key={s.key} className="flex items-center gap-1.5 text-xs">
                <span
                  className="size-2.5 rounded-full"
                  style={{ background: STATUS_COLORS[s.key] }}
                  aria-hidden="true"
                />
                <span className="text-muted-foreground">{s.name}</span>
                <span className="font-semibold">{s.value}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Активность */}
        <section
          aria-label={ACTIVITY_TITLE[period]}
          className="flex flex-col gap-3 rounded-2xl bg-card p-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">{ACTIVITY_TITLE[period]}</h2>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span
                  className="size-2 rounded-full bg-chart-1"
                  aria-hidden="true"
                />
                Сообщения
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="size-2 rounded-full bg-chart-2"
                  aria-hidden="true"
                />
                Заказы
              </span>
            </div>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={stats.activity}
                margin={{ top: 8, right: 4, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="gradMessages" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor="var(--chart-1)"
                      stopOpacity={0.35}
                    />
                    <stop
                      offset="100%"
                      stopColor="var(--chart-1)"
                      stopOpacity={0}
                    />
                  </linearGradient>
                  <linearGradient id="gradLeads" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor="var(--chart-2)"
                      stopOpacity={0.35}
                    />
                    <stop
                      offset="100%"
                      stopColor="var(--chart-2)"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="var(--border)"
                  strokeDasharray="3 6"
                />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                />
                <YAxis
                  allowDecimals={false}
                  width={26}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                />
                <Tooltip cursor={false} contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="messages"
                  name="Сообщения"
                  stroke="var(--chart-1)"
                  strokeWidth={2}
                  fill="url(#gradMessages)"
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 0 }}
                />
                <Area
                  type="monotone"
                  dataKey="leads"
                  name="Заказы"
                  stroke="var(--chart-2)"
                  strokeWidth={2}
                  fill="url(#gradLeads)"
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Доля AI в переписке */}
          <div className="flex flex-col gap-2 rounded-xl bg-secondary p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-medium">
                <NvidiaIcon className="size-3.5 text-primary" />
                Написано нейросетью
              </span>
              <span className="font-bold">
                {stats.aiMessages} из {stats.totalMessages} ({aiShare}%)
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={aiShare}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Доля сообщений, написанных нейросетью"
              className="h-1.5 overflow-hidden rounded-full bg-background"
            >
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${aiShare}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Диалогов: активных {stats.activeConversations}, завершённых{' '}
              {stats.completedConversations}
            </p>
          </div>
        </section>

        {/* AI-сводка */}
        <section
          aria-label="AI-сводка"
          className="flex flex-col gap-4 rounded-2xl border border-primary/20 bg-card p-5 lg:col-span-2"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/15">
              <NvidiaIcon className="size-4 text-primary" />
            </span>
            <div className="flex flex-col">
              <h2 className="text-sm font-bold">Сводка от нейросети</h2>
              <span className="text-[11px] text-muted-foreground">
                NVIDIA Nemotron 3 Ultra ·{' '}
                {PERIODS.find((p) => p.key === period)?.label.toLowerCase()}
              </span>
            </div>
          </div>
          {summary ? (
            <p className="rounded-xl bg-secondary p-4 text-sm leading-relaxed text-pretty">
              {summary}
            </p>
          ) : (
            <p className="text-sm leading-relaxed text-muted-foreground">
              Nemotron проанализирует цифры за выбранный период и скажет, как
              идут дела и что улучшить.
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="rounded-xl bg-destructive/10 px-4 py-3 text-xs leading-relaxed text-destructive"
            >
              {error}
            </p>
          )}
          <Button
            onClick={handleSummary}
            disabled={pending}
            className="h-11 w-full gap-2 rounded-full font-semibold sm:w-auto sm:self-start sm:px-6"
          >
            <NvidiaIcon className="size-4" />
            {pending
              ? 'Анализирует...'
              : summary
                ? 'Обновить сводку'
                : 'Получить сводку'}
          </Button>
        </section>
      </div>
    </main>
  )
}
