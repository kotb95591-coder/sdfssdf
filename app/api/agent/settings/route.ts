import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { profile } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { NextResponse } from 'next/server'

// Сохранение настроек AI-агента (вкл/выкл + список чатов)
export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) {
    return NextResponse.json({ error: 'Не авторизован' }, { status: 401 })
  }
  const userId = session.user.id

  const body = await req.json().catch(() => null)
  if (!body || typeof body.enabled !== 'boolean') {
    return NextResponse.json({ error: 'Неверные данные' }, { status: 400 })
  }

  const chats = typeof body.chats === 'string' ? body.chats.slice(0, 2000) : ''

  const [existing] = await db
    .select({ userId: profile.userId })
    .from(profile)
    .where(eq(profile.userId, userId))

  if (existing) {
    await db
      .update(profile)
      .set({ agentEnabled: body.enabled, agentChats: chats, updatedAt: new Date() })
      .where(eq(profile.userId, userId))
  } else {
    await db.insert(profile).values({
      userId,
      agentEnabled: body.enabled,
      agentChats: chats,
    })
  }

  return NextResponse.json({ ok: true })
}
