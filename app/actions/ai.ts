'use server'

import {
  NO_KEY_ERROR,
  callOpenRouter,
  friendlyAiError,
  getUserAiConfig,
} from '@/lib/ai'
import { db } from '@/lib/db'
import { conversations, leads, messages } from '@/lib/db/schema'
import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { getUserId } from './data'

// Сгенерировать AI-черновик ответа клиенту в диалоге.
// Черновик сохраняется со статусом 'draft' и ждёт одобрения владельца.
export async function generateDraftReply(conversationId: number) {
  const userId = await getUserId()

  const [conv] = await db
    .select()
    .from(conversations)
    .where(
      and(eq(conversations.id, conversationId), eq(conversations.userId, userId)),
    )
  if (!conv) throw new Error('Диалог не найден')

  const history = await db
    .select()
    .from(messages)
    .where(
      and(eq(messages.conversationId, conversationId), eq(messages.userId, userId)),
    )
    .orderBy(messages.createdAt)

  let leadContext = ''
  if (conv.leadId) {
    const [lead] = await db
      .select()
      .from(leads)
      .where(and(eq(leads.id, conv.leadId), eq(leads.userId, userId)))
    if (lead) {
      leadContext = `\nКонтекст заказа: "${lead.title}". ${lead.description ?? ''} Бюджет: ${lead.budget ?? 'не указан'}.`
    }
  }

  const dialog = history
    .filter((m) => m.status !== 'draft')
    .map((m) => `${m.direction === 'incoming' ? 'Клиент' : 'Я'}: ${m.content}`)
    .join('\n')

  const { apiKey, profileContext } = await getUserAiConfig(userId)
  if (!apiKey) return { error: NO_KEY_ERROR }

  let text: string
  try {
    text = await callOpenRouter(
      apiKey,
      `Ты — ассистент фрилансера-разработчика. Пишешь ответы клиентам от его имени: вежливо, по делу, без воды, на "вы". Не выдумывай цены и сроки, которых нет в профиле фрилансера или диалоге — вместо этого уточняй детали или предлагай созвон. Отвечай кратко (2-6 предложений), как в мессенджере. Не используй маркдаун и эмодзи. Отвечай только текстом сообщения, без пояснений.${leadContext}${profileContext}`,
      `Переписка с клиентом ${conv.clientName}:\n${dialog}\n\nНапиши следующий ответ клиенту от моего имени.`,
    )
  } catch (err) {
    return { error: friendlyAiError(err) }
  }

  // Удаляем старые неодобренные черновики этого диалога
  await db
    .delete(messages)
    .where(
      and(
        eq(messages.conversationId, conversationId),
        eq(messages.userId, userId),
        eq(messages.status, 'draft'),
      ),
    )

  const [draft] = await db
    .insert(messages)
    .values({
      userId,
      conversationId,
      direction: 'outgoing',
      content: text,
      status: 'draft',
      isAiGenerated: true,
    })
    .returning()

  revalidatePath('/')
  return { draft }
}

// Сгенерировать AI-черновик отклика на лид (первое сообщение заказчику)
export async function generateLeadPitch(leadId: number) {
  const userId = await getUserId()

  const [lead] = await db
    .select()
    .from(leads)
    .where(and(eq(leads.id, leadId), eq(leads.userId, userId)))
  if (!lead) throw new Error('Лид не найден')

  const { apiKey, profileContext } = await getUserAiConfig(userId)
  if (!apiKey) return { error: NO_KEY_ERROR }

  let text: string
  try {
    text = await callOpenRouter(
      apiKey,
      `Ты — ассистент фрилансера-разработчика. Пишешь первый отклик заказчику на его объявление: коротко, уверенно, по делу, на "вы". Покажи, что понял задачу, задай 1-2 уточняющих вопроса. Опирайся на реальные навыки и цены из профиля фрилансера, не выдумывай ничего сверх. 3-5 предложений, без маркдауна и эмодзи. Отвечай только текстом отклика, без пояснений.${profileContext}`,
      `Объявление заказчика:\nЗаголовок: ${lead.title}\nОписание: ${lead.description ?? '—'}\nБюджет: ${lead.budget ?? 'не указан'}\nИмя клиента: ${lead.clientName ?? '—'}\n\nНапиши отклик от моего имени.`,
    )
  } catch (err) {
    return { error: friendlyAiError(err) }
  }

  // Создаём или находим диалог для этого лида
  const [existing] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.leadId, leadId), eq(conversations.userId, userId)))

  let convId: number
  if (existing) {
    convId = existing.id
  } else {
    const [conv] = await db
      .insert(conversations)
      .values({
        userId,
        leadId,
        clientName: lead.clientName ?? 'Клиент',
        clientUsername: lead.clientContact?.replace('@', '') ?? null,
        status: 'active',
      })
      .returning()
    convId = conv.id
  }

  await db
    .delete(messages)
    .where(
      and(
        eq(messages.conversationId, convId),
        eq(messages.userId, userId),
        eq(messages.status, 'draft'),
      ),
    )

  await db.insert(messages).values({
    userId,
    conversationId: convId,
    direction: 'outgoing',
    content: text,
    status: 'draft',
    isAiGenerated: true,
  })

  await db
    .update(leads)
    .set({ status: 'contacted', updatedAt: new Date() })
    .where(and(eq(leads.id, leadId), eq(leads.userId, userId)))

  revalidatePath('/')
  return { conversationId: convId }
}
