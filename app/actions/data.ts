'use server'

import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { attachments, conversations, leads, messages, profile } from '@/lib/db/schema'
import { and, desc, eq, inArray } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { sendTelegramMessage } from '@/lib/telegram'

export async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Unauthorized')
  return session.user.id
}

// --- Диалоги -----------------------------------------------------------------

export async function getConversations() {
  const userId = await getUserId()
  const convs = await db
    .select()
    .from(conversations)
    .where(eq(conversations.userId, userId))
    .orderBy(desc(conversations.lastMessageAt))

  if (convs.length === 0) return []

  const convIds = convs.map((c) => c.id)
  const allMessages = await db
    .select()
    .from(messages)
    .where(
      and(eq(messages.userId, userId), inArray(messages.conversationId, convIds)),
    )
    .orderBy(desc(messages.createdAt))

  return convs.map((c) => {
    const convMessages = allMessages.filter((m) => m.conversationId === c.id)
    return {
      ...c,
      lastMessage: convMessages[0] ?? null,
      draftCount: convMessages.filter((m) => m.status === 'draft').length,
      unreadCount: convMessages.filter(
        (m) => m.direction === 'incoming' && m.status === 'received',
      ).length,
    }
  })
}

export async function getConversationDetail(conversationId: number) {
  const userId = await getUserId()
  const [conv] = await db
    .select()
    .from(conversations)
    .where(
      and(eq(conversations.id, conversationId), eq(conversations.userId, userId)),
    )
  if (!conv) return null

  const msgs = await db
    .select()
    .from(messages)
    .where(
      and(eq(messages.conversationId, conversationId), eq(messages.userId, userId)),
    )
    .orderBy(messages.createdAt)

  const files = await db
    .select()
    .from(attachments)
    .where(
      and(
        eq(attachments.conversationId, conversationId),
        eq(attachments.userId, userId),
      ),
    )
    .orderBy(desc(attachments.createdAt))

  return { conversation: conv, messages: msgs, attachments: files }
}

export async function deleteConversation(conversationId: number) {
  const userId = await getUserId()
  await db
    .delete(messages)
    .where(
      and(eq(messages.conversationId, conversationId), eq(messages.userId, userId)),
    )
  await db
    .delete(attachments)
    .where(
      and(
        eq(attachments.conversationId, conversationId),
        eq(attachments.userId, userId),
      ),
    )
  await db
    .delete(conversations)
    .where(
      and(eq(conversations.id, conversationId), eq(conversations.userId, userId)),
    )
  revalidatePath('/')
}

export async function completeConversation(conversationId: number) {
  const userId = await getUserId()
  const [conv] = await db
    .update(conversations)
    .set({ status: 'completed' })
    .where(
      and(eq(conversations.id, conversationId), eq(conversations.userId, userId)),
    )
    .returning()
  // Связанный заказ считаем выполненным
  if (conv?.leadId) {
    await db
      .update(leads)
      .set({ status: 'completed', updatedAt: new Date() })
      .where(and(eq(leads.id, conv.leadId), eq(leads.userId, userId)))
  }
  revalidatePath('/')
}

// --- Лиды --------------------------------------------------------------------

export async function getLeads() {
  const userId = await getUserId()
  return db
    .select()
    .from(leads)
    .where(eq(leads.userId, userId))
    .orderBy(desc(leads.createdAt))
}

export async function createLead(data: {
  title: string
  description?: string
  budget?: string
  clientName?: string
  clientContact?: string
  sourceUrl?: string
}) {
  const userId = await getUserId()
  await db.insert(leads).values({ ...data, userId, source: 'manual' })
  revalidatePath('/')
}

export async function updateLeadStatus(leadId: number, status: string) {
  const userId = await getUserId()
  await db
    .update(leads)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(leads.id, leadId), eq(leads.userId, userId)))
  revalidatePath('/')
}

// --- Сообщения и черновики -----------------------------------------------------

export async function updateDraft(messageId: number, content: string) {
  const userId = await getUserId()
  await db
    .update(messages)
    .set({ content })
    .where(and(eq(messages.id, messageId), eq(messages.userId, userId)))
}

export async function rejectDraft(messageId: number) {
  const userId = await getUserId()
  await db
    .delete(messages)
    .where(
      and(
        eq(messages.id, messageId),
        eq(messages.userId, userId),
        eq(messages.status, 'draft'),
      ),
    )
}

export async function approveAndSend(messageId: number, content: string) {
  const userId = await getUserId()
  const [msg] = await db
    .select()
    .from(messages)
    .where(and(eq(messages.id, messageId), eq(messages.userId, userId)))
  if (!msg) throw new Error('Сообщение не найдено')

  const [conv] = await db
    .select()
    .from(conversations)
    .where(
      and(eq(conversations.id, msg.conversationId), eq(conversations.userId, userId)),
    )

  const [userProfile] = await db
    .select()
    .from(profile)
    .where(eq(profile.userId, userId))

  let sentToTelegram = false
  if (conv?.clientTelegramId && userProfile?.telegramBotToken) {
    try {
      await sendTelegramMessage(
        userProfile.telegramBotToken,
        conv.clientTelegramId,
        content,
      )
      sentToTelegram = true
    } catch (e) {
      console.log('[v0] Telegram send failed:', e)
    }
  }

  await db
    .update(messages)
    .set({ content, status: sentToTelegram ? 'sent' : 'approved' })
    .where(and(eq(messages.id, messageId), eq(messages.userId, userId)))

  await db
    .update(conversations)
    .set({ lastMessageAt: new Date() })
    .where(and(eq(conversations.id, msg.conversationId), eq(conversations.userId, userId)))

  revalidatePath('/')
  return { sentToTelegram }
}

export async function sendManualMessage(conversationId: number, content: string) {
  const userId = await getUserId()
  const [conv] = await db
    .select()
    .from(conversations)
    .where(
      and(eq(conversations.id, conversationId), eq(conversations.userId, userId)),
    )
  if (!conv) throw new Error('Диалог не найден')

  const [userProfile] = await db
    .select()
    .from(profile)
    .where(eq(profile.userId, userId))

  let sentToTelegram = false
  if (conv.clientTelegramId && userProfile?.telegramBotToken) {
    try {
      await sendTelegramMessage(
        userProfile.telegramBotToken,
        conv.clientTelegramId,
        content,
      )
      sentToTelegram = true
    } catch (e) {
      console.log('[v0] Telegram send failed:', e)
    }
  }

  await db.insert(messages).values({
    userId,
    conversationId,
    direction: 'outgoing',
    content,
    status: sentToTelegram ? 'sent' : 'approved',
    isAiGenerated: false,
  })

  await db
    .update(conversations)
    .set({ lastMessageAt: new Date() })
    .where(eq(conversations.id, conversationId))

  revalidatePath('/')
}

export async function markIncomingRead(conversationId: number) {
  const userId = await getUserId()
  await db
    .update(messages)
    .set({ status: 'read' })
    .where(
      and(
        eq(messages.conversationId, conversationId),
        eq(messages.userId, userId),
        eq(messages.direction, 'incoming'),
        eq(messages.status, 'received'),
      ),
    )
}

// --- Профиль (память нейронки) ---------------------------------------------------

export async function getProfile() {
  const userId = await getUserId()
  const [p] = await db.select().from(profile).where(eq(profile.userId, userId))
  return p ?? null
}

export async function saveProfile(data: {
  about?: string
  services?: string
  pricing?: string
  tone?: string
  openrouterKey?: string
  telegramBotToken?: string
  agentEnabled?: boolean
  agentChats?: string
}) {
  const userId = await getUserId()
  await db
    .insert(profile)
    .values({ userId, ...data, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: profile.userId,
      set: { ...data, updatedAt: new Date() },
    })
  revalidatePath('/')
}

// --- Демо-данные ----------------------------------------------------------------

export async function seedDemoData() {
  const userId = await getUserId()

  const [lead1] = await db
    .insert(leads)
    .values({
      userId,
      source: 'telegram_channel',
      sourceUrl: 'https://t.me/freelance_orders',
      title: 'Нужен лендинг для кофейни',
      description:
        'Ищу разработчика для создания лендинга кофейни: меню, карта, форма брони столика. Дизайн есть в Figma.',
      budget: '30 000 ₽',
      clientName: 'Анна',
      clientContact: '@anna_coffee',
      status: 'new',
    })
    .returning()

  await db.insert(leads).values({
    userId,
    source: 'telegram_channel',
    sourceUrl: 'https://t.me/dev_jobs',
    title: 'Телеграм-бот для записи клиентов',
    description:
      'Салону красоты нужен бот: запись на услуги, напоминания, отзывы. Оплата по этапам.',
    budget: '45 000 ₽',
    clientName: 'Марат',
    clientContact: '@marat_beauty',
    status: 'new',
  })

  const [conv] = await db
    .insert(conversations)
    .values({
      userId,
      leadId: lead1.id,
      clientName: 'Анна',
      clientUsername: 'anna_coffee',
      status: 'active',
    })
    .returning()

  await db.insert(messages).values([
    {
      userId,
      conversationId: conv.id,
      direction: 'incoming',
      content:
        'Привет! Видела ваш отклик. Нужен лендинг для кофейни, дизайн готов в Figma. Сколько по срокам и цене?',
      status: 'received',
    },
  ])

  await db.insert(attachments).values({
    userId,
    conversationId: conv.id,
    fileName: 'coffee-design.fig',
    fileUrl: '#',
    fileType: 'figma',
    fileSize: 2400000,
  })

  revalidatePath('/')
}
