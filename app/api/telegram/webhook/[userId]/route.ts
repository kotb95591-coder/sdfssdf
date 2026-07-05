import { callOpenRouter, getUserAiConfig } from '@/lib/ai'
import { db } from '@/lib/db'
import {
  attachments,
  conversations,
  leads,
  messages,
  profile,
} from '@/lib/db/schema'
import {
  getTelegramFilePath,
  sendTelegramMessage,
  telegramFileUrl,
} from '@/lib/telegram'
import { and, eq } from 'drizzle-orm'

// Вебхук Telegram конкретного пользователя: клиент пишет его боту ->
// сообщение попадает в дашборд, агент (если включён) сам отвечает нейросетью.

export async function POST(
  req: Request,
  { params }: { params: Promise<{ userId: string }> },
) {
  const { userId } = await params

  const [userProfile] = await db
    .select()
    .from(profile)
    .where(eq(profile.userId, userId))
  if (!userProfile?.telegramBotToken) return Response.json({ ok: true })

  // Проверка секрета вебхука
  const secret = req.headers.get('x-telegram-bot-api-secret-token')
  if (userProfile.webhookSecret && secret !== userProfile.webhookSecret) {
    return new Response('Forbidden', { status: 403 })
  }

  const token = userProfile.telegramBotToken
  const update = await req.json()
  const msg = update?.message
  if (!msg?.chat?.id) return Response.json({ ok: true })

  // Группы/каналы пропускаем — диалоги ведём только в личке
  if (msg.chat.type && msg.chat.type !== 'private') {
    return Response.json({ ok: true })
  }

  const chatId = String(msg.chat.id)
  const fromName: string =
    [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ') ||
    msg.from?.username ||
    'Клиент'
  const username: string | null = msg.from?.username ?? null

  // Найти или создать диалог по telegram chat id
  let [conv] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.clientTelegramId, chatId),
        eq(conversations.userId, userId),
      ),
    )

  let isNewClient = false
  if (!conv) {
    // Привязать к диалогу, созданному из отклика на заказ (по username)
    if (username) {
      const [byUsername] = await db
        .select()
        .from(conversations)
        .where(
          and(
            eq(conversations.clientUsername, username),
            eq(conversations.userId, userId),
          ),
        )
      if (byUsername) {
        await db
          .update(conversations)
          .set({ clientTelegramId: chatId })
          .where(eq(conversations.id, byUsername.id))
        conv = { ...byUsername, clientTelegramId: chatId }
      }
    }

    if (!conv) {
      isNewClient = true
      const [created] = await db
        .insert(conversations)
        .values({
          userId,
          clientName: fromName,
          clientTelegramId: chatId,
          clientUsername: username,
          status: 'active',
        })
        .returning()
      conv = created

      // Новый клиент с улицы — фиксируем как заказ
      await db.insert(leads).values({
        userId,
        source: 'telegram_inbound',
        title: `Входящий клиент: ${fromName}`,
        description: msg.text || msg.caption || null,
        clientName: fromName,
        clientContact: username ? `@${username}` : null,
        status: 'new',
      })
    }
  }

  // Сохраняем текст сообщения
  const text: string = msg.text || msg.caption || ''
  const [savedMessage] = await db
    .insert(messages)
    .values({
      userId,
      conversationId: conv.id,
      direction: 'incoming',
      content: text || '[файл]',
      status: 'received',
      telegramMessageId: String(msg.message_id),
    })
    .returning()

  // Сохраняем файлы (документы, фото)
  try {
    if (msg.document) {
      const filePath = await getTelegramFilePath(token, msg.document.file_id)
      await db.insert(attachments).values({
        userId,
        messageId: savedMessage.id,
        conversationId: conv.id,
        fileName: msg.document.file_name || 'document',
        fileUrl: telegramFileUrl(token, filePath),
        fileType: msg.document.mime_type ?? null,
        fileSize: msg.document.file_size ?? null,
      })
    }
    if (Array.isArray(msg.photo) && msg.photo.length > 0) {
      const largest = msg.photo[msg.photo.length - 1]
      const filePath = await getTelegramFilePath(token, largest.file_id)
      await db.insert(attachments).values({
        userId,
        messageId: savedMessage.id,
        conversationId: conv.id,
        fileName: `photo_${msg.message_id}.jpg`,
        fileUrl: telegramFileUrl(token, filePath),
        fileType: 'image/jpeg',
        fileSize: largest.file_size ?? null,
      })
    }
  } catch (e) {
    console.log('[v0] Failed to save attachment:', e)
  }

  await db
    .update(conversations)
    .set({ lastMessageAt: new Date() })
    .where(eq(conversations.id, conv.id))

  // Агент включён — нейросеть отвечает клиенту сама
  if (userProfile.agentEnabled && text) {
    try {
      const { apiKey, profileContext } = await getUserAiConfig(userId)
      if (apiKey) {
        const history = await db
          .select()
          .from(messages)
          .where(
            and(
              eq(messages.conversationId, conv.id),
              eq(messages.userId, userId),
            ),
          )
          .orderBy(messages.createdAt)

        const dialog = history
          .filter((m) => m.status !== 'draft')
          .slice(-20)
          .map((m) => `${m.direction === 'incoming' ? 'Клиент' : 'Я'}: ${m.content}`)
          .join('\n')

        const reply = await callOpenRouter(
          apiKey,
          `Ты — ассистент фрилансера-разработчика, отвечаешь клиентам в Telegram от его имени. Вежливо, по делу, на "вы". Не выдумывай цены и сроки, которых нет в профиле — уточняй детали. 2-5 предложений, без маркдауна и эмодзи. Отвечай только текстом сообщения.${profileContext}`,
          `Переписка с клиентом ${conv.clientName}:\n${dialog}\n\nНапиши следующий ответ клиенту.`,
        )

        await sendTelegramMessage(token, chatId, reply)
        await db.insert(messages).values({
          userId,
          conversationId: conv.id,
          direction: 'outgoing',
          content: reply,
          status: 'sent',
          isAiGenerated: true,
        })
        await db
          .update(conversations)
          .set({ lastMessageAt: new Date() })
          .where(eq(conversations.id, conv.id))
      }
    } catch (e) {
      console.log('[v0] Agent auto-reply failed:', e)
    }
  } else if (isNewClient) {
    await sendTelegramMessage(
      token,
      chatId,
      'Здравствуйте! Получил ваше сообщение, отвечу в ближайшее время.',
    ).catch(() => {})
  }

  return Response.json({ ok: true })
}
