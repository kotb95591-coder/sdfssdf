import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { profile } from '@/lib/db/schema'
import { getTelegramBotInfo, setTelegramWebhook } from '@/lib/telegram'
import { eq } from 'drizzle-orm'
import { randomBytes } from 'node:crypto'
import { headers } from 'next/headers'

// Подключает бота пользователя: сохраняет токен из формы, проверяет его и регистрирует вебхук.
export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return new Response('Unauthorized', { status: 401 })
  const userId = session.user.id

  const [userProfile] = await db
    .select()
    .from(profile)
    .where(eq(profile.userId, userId))

  // Токен приходит из формы; если не прислали — берём сохранённый ранее
  const body = await req.json().catch(() => null)
  const token: string | undefined =
    (typeof body?.token === 'string' && body.token.trim()) ||
    userProfile?.telegramBotToken?.trim() ||
    undefined

  if (!token) {
    return Response.json(
      { ok: false, error: 'Вставьте токен бота от @BotFather' },
      { status: 400 },
    )
  }

  const base =
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : process.env.V0_RUNTIME_URL)

  if (!base) {
    return Response.json(
      { ok: false, error: 'Не удалось определить URL приложения' },
      { status: 400 },
    )
  }

  try {
    // Сначала проверяем токен у Telegram — не сохраняем мусор
    const bot = await getTelegramBotInfo(token)

    // Секрет вебхука — свой на пользователя
    const secret =
      userProfile?.webhookSecret ?? randomBytes(16).toString('hex')

    // Сохраняем токен и секрет в профиль (создаём профиль, если его ещё нет)
    if (userProfile) {
      await db
        .update(profile)
        .set({
          telegramBotToken: token,
          webhookSecret: secret,
          updatedAt: new Date(),
        })
        .where(eq(profile.userId, userId))
    } else {
      await db.insert(profile).values({
        userId,
        telegramBotToken: token,
        webhookSecret: secret,
      })
    }

    await setTelegramWebhook(token, `${base}/api/telegram/webhook/${userId}`, secret)

    // Превью v0 закрыто для внешних запросов — Telegram не сможет доставить сообщения
    const isPreview = base.includes('vusercontent.net')
    return Response.json({
      ok: true,
      botUsername: bot.username,
      warning: isPreview
        ? 'Сейчас сайт работает в режиме предпросмотра — Telegram не может доставлять сюда сообщения клиентов. Опубликуйте сайт (кнопка Publish) и нажмите «Подключить бота» ещё раз на опубликованном сайте.'
        : null,
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Ошибка'
    const friendly =
      msg.includes('401') || msg.toLowerCase().includes('unauthorized')
        ? 'Telegram не принял токен. Проверьте, что скопировали его полностью из @BotFather.'
        : msg
    return Response.json({ ok: false, error: friendly }, { status: 500 })
  }
}
