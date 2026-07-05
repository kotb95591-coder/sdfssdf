'use server'

import { callOpenRouter, friendlyAiError, getUserAiConfig } from '@/lib/ai'
import { db } from '@/lib/db'
import { conversations, leads, messages } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { getUserId } from './data'

export type StatsPeriod = 'all' | 'month' | 'week'

export type BusinessStats = {
  period: StatsPeriod
  totalLeads: number
  completed: number
  failed: number
  inProgress: number
  newLeads: number
  revenue: number
  potentialRevenue: number
  avgCheck: number
  conversionRate: number
  activeConversations: number
  completedConversations: number
  totalMessages: number
  aiMessages: number
  byStatus: { name: string; value: number; key: string }[]
  activity: { label: string; leads: number; messages: number; revenue: number }[]
}

// Парсим сумму из строки бюджета ("30 000 ₽", "от 45000 руб")
function parseBudget(budget: string | null): number {
  if (!budget) return 0
  const digits = budget.replace(/[^\d]/g, '')
  return digits ? Number.parseInt(digits, 10) : 0
}

const DAY_NAMES = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
const MONTH_NAMES = [
  'Янв',
  'Фев',
  'Мар',
  'Апр',
  'Май',
  'Июн',
  'Июл',
  'Авг',
  'Сен',
  'Окт',
  'Ноя',
  'Дек',
]

// Начало периода: null = всё время
function periodStart(period: StatsPeriod): Date | null {
  if (period === 'all') return null
  const d = new Date()
  if (period === 'week') d.setDate(d.getDate() - 6)
  else d.setDate(d.getDate() - 29)
  d.setHours(0, 0, 0, 0)
  return d
}

type Bucket = { start: Date; end: Date; label: string }

// Корзины для графика активности под каждый период
function buildBuckets(period: StatsPeriod): Bucket[] {
  const now = new Date()
  if (period === 'week') {
    // 7 дней по дням
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now)
      d.setDate(d.getDate() - (6 - i))
      const start = new Date(d)
      start.setHours(0, 0, 0, 0)
      const end = new Date(d)
      end.setHours(23, 59, 59, 999)
      return { start, end, label: DAY_NAMES[d.getDay()] }
    })
  }
  if (period === 'month') {
    // 30 дней по неделям-пятидневкам (6 корзин по 5 дней)
    return Array.from({ length: 6 }, (_, i) => {
      const start = new Date(now)
      start.setDate(start.getDate() - 29 + i * 5)
      start.setHours(0, 0, 0, 0)
      const end = new Date(start)
      end.setDate(end.getDate() + 4)
      end.setHours(23, 59, 59, 999)
      return {
        start,
        end,
        label: `${start.getDate()}.${String(start.getMonth() + 1).padStart(2, '0')}`,
      }
    })
  }
  // Всё время: последние 6 месяцев
  return Array.from({ length: 6 }, (_, i) => {
    const start = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1)
    const end = new Date(now.getFullYear(), now.getMonth() - (5 - i) + 1, 0)
    end.setHours(23, 59, 59, 999)
    return { start, end, label: MONTH_NAMES[start.getMonth()] }
  })
}

export async function getBusinessStats(
  period: StatsPeriod = 'all',
): Promise<BusinessStats> {
  const userId = await getUserId()

  const [allLeads, allConvs, allMessages] = await Promise.all([
    db.select().from(leads).where(eq(leads.userId, userId)),
    db.select().from(conversations).where(eq(conversations.userId, userId)),
    db.select().from(messages).where(eq(messages.userId, userId)),
  ])

  // Фильтр по периоду
  const start = periodStart(period)
  const periodLeads = start
    ? allLeads.filter((l) => l.createdAt >= start)
    : allLeads
  const periodConvs = start
    ? allConvs.filter((c) => c.createdAt >= start)
    : allConvs
  const periodMessages = start
    ? allMessages.filter((m) => m.createdAt >= start)
    : allMessages

  const completed = periodLeads.filter((l) => l.status === 'completed')
  const failed = periodLeads.filter(
    (l) => l.status === 'failed' || l.status === 'rejected',
  )
  const inProgress = periodLeads.filter(
    (l) => l.status === 'contacted' || l.status === 'in_progress',
  )
  const newLeads = periodLeads.filter((l) => l.status === 'new')

  const revenue = completed.reduce((sum, l) => sum + parseBudget(l.budget), 0)
  const potentialRevenue = [...inProgress, ...newLeads].reduce(
    (sum, l) => sum + parseBudget(l.budget),
    0,
  )
  const avgCheck = completed.length > 0 ? Math.round(revenue / completed.length) : 0
  const closedCount = completed.length + failed.length
  const conversionRate =
    closedCount > 0 ? Math.round((completed.length / closedCount) * 100) : 0

  // График активности: корзины зависят от периода
  const activity = buildBuckets(period).map((b) => ({
    label: b.label,
    leads: allLeads.filter((l) => l.createdAt >= b.start && l.createdAt <= b.end)
      .length,
    messages: allMessages.filter(
      (m) => m.createdAt >= b.start && m.createdAt <= b.end,
    ).length,
    revenue: allLeads
      .filter(
        (l) =>
          l.status === 'completed' &&
          l.updatedAt >= b.start &&
          l.updatedAt <= b.end,
      )
      .reduce((sum, l) => sum + parseBudget(l.budget), 0),
  }))

  return {
    period,
    totalLeads: periodLeads.length,
    completed: completed.length,
    failed: failed.length,
    inProgress: inProgress.length,
    newLeads: newLeads.length,
    revenue,
    potentialRevenue,
    avgCheck,
    conversionRate,
    activeConversations: periodConvs.filter((c) => c.status === 'active').length,
    completedConversations: periodConvs.filter((c) => c.status === 'completed')
      .length,
    totalMessages: periodMessages.length,
    aiMessages: periodMessages.filter((m) => m.isAiGenerated).length,
    byStatus: [
      { name: 'Выполнено', value: completed.length, key: 'completed' },
      { name: 'В работе', value: inProgress.length, key: 'inProgress' },
      { name: 'Новые', value: newLeads.length, key: 'new' },
      { name: 'Сорвалось', value: failed.length, key: 'failed' },
    ].filter((s) => s.value > 0),
    activity,
  }
}

const PERIOD_LABEL: Record<StatsPeriod, string> = {
  all: 'за всё время',
  month: 'за последние 30 дней',
  week: 'за последние 7 дней',
}

// AI-сводка по бизнесу: нейросеть анализирует цифры и пишет выводы
export async function getAiBusinessSummary(
  period: StatsPeriod = 'all',
): Promise<{ summary?: string; error?: string }> {
  const userId = await getUserId()
  const { apiKey } = await getUserAiConfig(userId)
  if (!apiKey) {
    return { error: 'Добавьте API-ключ OpenRouter в «Мой профиль»' }
  }

  const stats = await getBusinessStats(period)

  try {
    const summary = await callOpenRouter(
      apiKey,
      'Ты — бизнес-аналитик фрилансера. Тебе дают цифры его работы с клиентами. Напиши короткую сводку (3-5 предложений) на русском: как идут дела, что хорошо, что стоит улучшить. Пиши по-простому, без воды, без маркдауна и эмодзи. Обращайся на "вы".',
      `Статистика ${PERIOD_LABEL[period]}:\nВсего заказов: ${stats.totalLeads}\nВыполнено: ${stats.completed}\nВ работе: ${stats.inProgress}\nНовых: ${stats.newLeads}\nСорвалось: ${stats.failed}\nКонверсия в выполненные среди закрытых: ${stats.conversionRate}%\nВыручка с выполненных: ${stats.revenue} руб\nСредний чек: ${stats.avgCheck} руб\nПотенциальная выручка (в работе и новые): ${stats.potentialRevenue} руб\nАктивных диалогов: ${stats.activeConversations}\nЗавершённых диалогов: ${stats.completedConversations}\nВсего сообщений: ${stats.totalMessages}, из них написано нейросетью: ${stats.aiMessages}`,
    )
    return { summary }
  } catch (err) {
    console.log('[v0] AI summary error:', err)
    return { error: friendlyAiError(err) }
  }
}
