import { callOpenRouter, getUserAiConfig } from '@/lib/ai'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { agentActivity, profile } from '@/lib/db/schema'
import { sendTelegramMessage } from '@/lib/telegram'
import { and, eq, gte } from 'drizzle-orm'
import { headers } from 'next/headers'

// Агент: рассылает поисковые сообщения в указанные чаты (не чаще 2 в день на чат).
// POST — запуск вручную владельцем из интерфейса.
// GET — запуск по крону (Vercel Cron) для всех включённых агентов.

const DAILY_LIMIT = 2

async function runAgentForUser(userId: string): Promise<{
  sent: string[]
  skipped: string[]
  errors: string[]
}> {
  const result = { sent: [] as string[], skipped: [] as string[], errors: [] as string[] }

  const [userProfile] = await db
    .select()
    .from(profile)
    .where(eq(profile.userId, userId))

  if (!userProfile?.agentEnabled) {
    result.errors.push('Агент выключен')
    return result
  }
  const token = userProfile.telegramBotToken?.trim()
  if (!token) {
    result.errors.push('Не задан токен бота')
    return result
  }
  const chats = (userProfile.agentChats ?? '')
    .split(/[\n,]+/)
    .map((c) => c.trim())
    .filter(Boolean)
  if (chats.length === 0) {
    result.errors.push('Не указаны чаты для поиска клиентов')
    return result
  }

  const { apiKey, profileContext } = await getUserAiConfig(userId)
  if (!apiKey) {
    result.errors.push('Не задан API-ключ OpenRouter')
    return result
  }

  const dayStart = new Date()
  dayStart.setHours(0, 0, 0, 0)

  for (const chat of chats) {
    // Лимит: не больше 2 сообщений в день в один чат
    const todays = await db
      .select()
      .from(agentActivity)
      .where(
        and(
          eq(agentActivity.userId, userId),
          eq(agentActivity.chatId, chat),
          gte(agentActivity.createdAt, dayStart),
        ),
      )
    if (todays.length >= DAILY_LIMIT) {
      result.skipped.push(chat)
      continue
    }

    try {
      const text = await callOpenRouter(
        apiKey,
        `Ты — фрилансер-разработчик, пишешь короткое сообщение в Telegram-чат для поиска заказов. Представься по делу, перечисли 2-3 главные услуги и предложи писать в личку боту. Дружелюбно, без навязчивости, без маркдауна и эмодзи, 2-4 предложения. Каждый раз формулируй немного по-разному. Отвечай только текстом сообщения.${profileContext}`,
        'Напиши сообщение для поиска клиентов в чате фрилансеров.',
      )
      await sendTelegramMessage(token, chat, text)
      await db.insert(agentActivity).values({ userId, chatId: chat, kind: 'outreach' })
      result.sent.push(chat)
    } catch (e) {
      const raw = e instanceof Error ? e.message : 'ошибка'
      // Переводим частые ошибки Telegram на понятный язык
      let friendly = raw.slice(0, 120)
      if (raw.includes('not a member')) {
        friendly = 'бот не добавлен в этот чат — добавьте его как участника'
      } else if (raw.includes('chat not found')) {
        friendly = 'чат не найден — проверьте @юзернейм'
      } else if (raw.includes('not enough rights') || raw.includes('have no rights')) {
        friendly = 'у бота нет прав писать в этот чат'
      } else if (raw.includes('kicked')) {
        friendly = 'бота удалили из этого чата'
      }
      result.errors.push(`${chat}: ${friendly}`)
    }
  }

  return result
}

// Ручной запуск владельцем
export async function POST() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return new Response('Unauthorized', { status: 401 })

  const result = await runAgentForUser(session.user.id)
  return Response.json({ ok: true, ...result })
}

// Запуск по крону — обходит всех пользователей с включённым агентом
export async function GET(req: Request) {
  const authHeader = req.headers.get('authorization')
  if (
    process.env.CRON_SECRET &&
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return new Response('Unauthorized', { status: 401 })
  }

  const enabled = await db
    .select()
    .from(profile)
    .where(eq(profile.agentEnabled, true))

  const results: Record<string, unknown> = {}
  for (const p of enabled) {
    results[p.userId] = await runAgentForUser(p.userId)
  }
  return Response.json({ ok: true, results })
}
