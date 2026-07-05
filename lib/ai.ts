import { db } from '@/lib/db'
import { profile } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'

// Бесплатная NVIDIA Nemotron 3 Ultra через OpenRouter (ключ у каждого пользователя свой)
export const OPENROUTER_MODEL = 'nvidia/nemotron-3-ultra-550b-a55b:free'

export const NO_KEY_ERROR =
  'Не указан API-ключ OpenRouter. Добавьте его в «Мой профиль» — это бесплатно: openrouter.ai/keys'

// Понятное сообщение вместо технической ошибки AI-провайдера
export function friendlyAiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  if (msg.includes('401') || msg.includes('403') || msg.includes('No auth')) {
    return 'Ключ OpenRouter не принят. Проверьте его в «Мой профиль».'
  }
  if (msg.includes('429') || msg.includes('rate') || msg.includes('quota')) {
    return 'Лимит бесплатных запросов OpenRouter исчерпан. Подождите минуту и попробуйте снова.'
  }
  return 'Не удалось сгенерировать ответ. Попробуйте ещё раз.'
}

// Профиль пользователя: его API-ключ + контекст о нём для нейронки
export async function getUserAiConfig(userId: string): Promise<{
  apiKey: string | null
  profileContext: string
}> {
  const [p] = await db.select().from(profile).where(eq(profile.userId, userId))
  const parts: string[] = []
  if (p?.about) parts.push(`Обо мне: ${p.about}`)
  if (p?.services) parts.push(`Мои услуги и навыки: ${p.services}`)
  if (p?.pricing) parts.push(`Мои цены и условия: ${p.pricing}`)
  if (p?.tone) parts.push(`Мой стиль общения: ${p.tone}`)
  return {
    apiKey: p?.openrouterKey?.trim() || null,
    profileContext:
      parts.length > 0
        ? `\n\nИнформация о фрилансере, от имени которого ты пишешь (используй её в ответах, называй реальные навыки и цены отсюда):\n${parts.join('\n')}`
        : '',
  }
}

// Прямой вызов OpenRouter Chat Completions с ключом пользователя
export async function callOpenRouter(
  apiKey: string,
  system: string,
  prompt: string,
): Promise<string> {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: OPENROUTER_MODEL,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
    }),
  })
  if (!res.ok) {
    const body = await res.text()
    throw new Error(`OpenRouter ${res.status}: ${body.slice(0, 300)}`)
  }
  const data = await res.json()
  const text: string | undefined = data?.choices?.[0]?.message?.content
  if (!text) throw new Error('OpenRouter вернул пустой ответ')
  // Nemotron может добавлять блок рассуждений — убираем его
  return text.replace(/<think>[\s\S]*?<\/think>/g, '').trim()
}
