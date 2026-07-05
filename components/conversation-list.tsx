'use client'

import { completeConversation, deleteConversation } from '@/app/actions/data'
import { formatRelativeTime } from '@/lib/format'
import type { ConversationWithMeta } from '@/lib/types'
import { CircleCheckBig, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'

function initials(name: string) {
  return name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

const AVATAR_COLORS = [
  'bg-chart-1/20 text-chart-1',
  'bg-chart-2/20 text-chart-2',
  'bg-chart-3/20 text-chart-3',
]

const ACTIONS_WIDTH = 132

// Карточка диалога со свайпом влево: «Завершить» и «Удалить»
function SwipeableConversation({
  c,
  colorIndex,
}: {
  c: ConversationWithMeta
  colorIndex: number
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [offset, setOffset] = useState(0)
  const startX = useRef<number | null>(null)
  const startOffset = useRef(0)
  const moved = useRef(false)

  const onPointerDown = (e: React.PointerEvent) => {
    startX.current = e.clientX
    startOffset.current = offset
    moved.current = false
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (startX.current === null) return
    const dx = e.clientX - startX.current
    if (Math.abs(dx) > 6) moved.current = true
    const next = Math.min(0, Math.max(-ACTIONS_WIDTH, startOffset.current + dx))
    setOffset(next)
  }

  const onPointerUp = () => {
    if (startX.current === null) return
    startX.current = null
    // Дотянули больше чем на половину — фиксируем открытые действия
    setOffset(offset < -ACTIONS_WIDTH / 2 ? -ACTIONS_WIDTH : 0)
  }

  const openChat = () => {
    if (moved.current || offset !== 0) {
      setOffset(0)
      return
    }
    router.push(`/chat/${c.id}`)
  }

  const handleComplete = () => {
    startTransition(async () => {
      await completeConversation(c.id)
      router.refresh()
    })
  }

  const handleDelete = () => {
    startTransition(async () => {
      await deleteConversation(c.id)
      router.refresh()
    })
  }

  const isCompleted = c.status === 'completed'

  return (
    <li className="relative overflow-hidden rounded-2xl">
      {/* Действия под карточкой */}
      <div className="absolute inset-y-0 right-0 flex items-stretch">
        <button
          type="button"
          onClick={handleComplete}
          disabled={pending || isCompleted}
          aria-label="Завершить диалог"
          className="flex w-16 flex-col items-center justify-center gap-1 bg-success/15 text-success transition-opacity disabled:opacity-40"
        >
          <CircleCheckBig className="size-5" aria-hidden="true" />
          <span className="text-[10px] font-semibold">Готово</span>
        </button>
        <button
          type="button"
          onClick={handleDelete}
          disabled={pending}
          aria-label="Удалить диалог"
          className="flex w-16 flex-col items-center justify-center gap-1 rounded-r-2xl bg-destructive/15 text-destructive transition-opacity disabled:opacity-40"
        >
          <Trash2 className="size-5" aria-hidden="true" />
          <span className="text-[10px] font-semibold">Удалить</span>
        </button>
      </div>

      {/* Сама карточка (свайпается) */}
      <div
        role="button"
        tabIndex={0}
        onClick={openChat}
        onKeyDown={(e) => {
          if (e.key === 'Enter') openChat()
          if (e.key === 'Delete') handleDelete()
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{
          transform: `translateX(${offset}px)`,
          transition: startX.current === null ? 'transform 0.2s ease' : 'none',
        }}
        className="relative flex w-full cursor-pointer touch-pan-y select-none items-center gap-3.5 rounded-2xl bg-card p-4 text-left transition-colors hover:bg-secondary"
      >
        <div
          className={`flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ${AVATAR_COLORS[colorIndex % AVATAR_COLORS.length]}`}
          aria-hidden="true"
        >
          {initials(c.clientName)}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-sm font-semibold">
                {c.clientName}
              </span>
              {isCompleted && (
                <CircleCheckBig
                  className="size-3.5 shrink-0 text-success"
                  aria-label="Диалог завершён"
                />
              )}
            </span>
            <span className="shrink-0 text-xs text-muted-foreground">
              {formatRelativeTime(c.lastMessageAt)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="truncate text-sm text-muted-foreground">
              {c.lastMessage
                ? (c.lastMessage.direction === 'outgoing' ? 'Вы: ' : '') +
                  c.lastMessage.content
                : 'Нет сообщений'}
            </span>
            <span className="flex shrink-0 items-center gap-1.5">
              {c.draftCount > 0 && (
                <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-semibold text-warning">
                  Черновик
                </span>
              )}
              {c.unreadCount > 0 && (
                <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  {c.unreadCount}
                </span>
              )}
            </span>
          </div>
        </div>
      </div>
    </li>
  )
}

export function ConversationList({
  conversations,
}: {
  conversations: ConversationWithMeta[]
}) {
  if (conversations.length === 0) {
    return (
      <div className="rounded-2xl bg-card px-6 py-10 text-center">
        <p className="text-sm font-semibold">Нет диалогов</p>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground text-pretty">
          Откликнитесь на заказ во вкладке «Заказы» — AI напишет черновик
          первого сообщения.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-3">
        {conversations.map((c, i) => (
          <SwipeableConversation key={c.id} c={c} colorIndex={i} />
        ))}
      </ul>
      <p className="px-2 text-[11px] text-muted-foreground">
        Свайпните диалог влево, чтобы завершить или удалить
      </p>
    </div>
  )
}
