'use client'

import { generateDraftReply } from '@/app/actions/ai'
import {
  approveAndSend,
  rejectDraft,
  sendManualMessage,
} from '@/app/actions/data'
import { NvidiaIcon } from '@/components/nvidia-icon'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { formatFileSize, formatRelativeTime } from '@/lib/format'
import type { Attachment, Conversation, Message } from '@/lib/types'
import {
  AtSign,
  CheckCheck,
  ChevronLeft,
  CircleCheckBig,
  Paperclip,
  SendHorizontal,
  Trash2,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'

export function ChatScreen({
  conversation,
  messages,
  attachments,
}: {
  conversation: Conversation
  messages: Message[]
  attachments: Attachment[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [generating, setGenerating] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)
  const [manualText, setManualText] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  const draft = messages.find((m) => m.status === 'draft')
  const visibleMessages = messages.filter((m) => m.status !== 'draft')
  const [draftText, setDraftText] = useState(draft?.content ?? '')

  useEffect(() => {
    setDraftText(draft?.content ?? '')
  }, [draft?.id, draft?.content])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  const handleGenerate = () => {
    setGenerating(true)
    setAiError(null)
    startTransition(async () => {
      try {
        const result = await generateDraftReply(conversation.id)
        if (result && 'error' in result && result.error) {
          setAiError(result.error)
        } else {
          router.refresh()
        }
      } catch {
        setAiError('Не удалось сгенерировать ответ. Попробуйте ещё раз.')
      } finally {
        setGenerating(false)
      }
    })
  }

  const handleApprove = () => {
    if (!draft || !draftText.trim()) return
    startTransition(async () => {
      await approveAndSend(draft.id, draftText.trim())
      router.refresh()
    })
  }

  const handleReject = () => {
    if (!draft) return
    startTransition(async () => {
      await rejectDraft(draft.id)
      router.refresh()
    })
  }

  const handleManualSend = () => {
    const text = manualText.trim()
    if (!text) return
    setManualText('')
    startTransition(async () => {
      await sendManualMessage(conversation.id, text)
      router.refresh()
    })
  }

  return (
    <main className="flex h-svh flex-col bg-background">
      {/* Шапка */}
      <header className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 py-3">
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
        {/* Клик по имени — профиль заказчика */}
        <Dialog>
          <DialogTrigger
            render={
              <button
                type="button"
                className="flex min-w-0 flex-col items-start rounded-lg text-left transition-opacity hover:opacity-80"
                aria-label={`Профиль заказчика ${conversation.clientName}`}
              />
            }
          >
            <span className="truncate text-sm font-bold leading-tight">
              {conversation.clientName}
            </span>
            <span className="text-xs text-muted-foreground">
              {conversation.clientUsername
                ? `@${conversation.clientUsername}`
                : conversation.clientTelegramId
                  ? 'Telegram'
                  : 'не привязан к Telegram'}
            </span>
          </DialogTrigger>
          <DialogContent className="max-w-xs gap-0 p-6">
            <DialogHeader className="sr-only">
              <DialogTitle>Профиль заказчика</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col items-center gap-4 pt-2">
              <div
                className="flex size-20 items-center justify-center rounded-full bg-chart-1/20 text-2xl font-bold text-chart-1"
                aria-hidden="true"
              >
                {conversation.clientName
                  .split(' ')
                  .map((w) => w[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </div>
              <div className="flex flex-col items-center gap-1">
                <span className="text-lg font-bold">
                  {conversation.clientName}
                </span>
                {conversation.clientUsername ? (
                  <a
                    href={`https://t.me/${conversation.clientUsername}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-sm text-primary"
                  >
                    <AtSign className="size-3.5" aria-hidden="true" />
                    {conversation.clientUsername}
                  </a>
                ) : (
                  <span className="text-sm text-muted-foreground">
                    юзернейм не указан
                  </span>
                )}
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  conversation.status === 'completed'
                    ? 'bg-success/15 text-success'
                    : 'bg-primary/15 text-primary'
                }`}
              >
                {conversation.status === 'completed'
                  ? 'Диалог завершён'
                  : conversation.clientTelegramId
                    ? 'На связи в Telegram'
                    : 'Ещё не написал боту'}
              </span>
            </div>
          </DialogContent>
        </Dialog>
        {conversation.status === 'completed' && (
          <CircleCheckBig
            className="ml-auto size-4 shrink-0 text-success"
            aria-label="Завершён"
          />
        )}
      </header>

      {/* Файлы клиента */}
      {attachments.length > 0 && (
        <div className="mx-auto w-full max-w-3xl px-4 pb-2">
          <div className="flex gap-2 overflow-x-auto">
            {attachments.map((f) => (
              <a
                key={f.id}
                href={f.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex shrink-0 items-center gap-2 rounded-full bg-card px-3.5 py-2 text-xs transition-colors hover:bg-secondary"
              >
                <Paperclip className="size-3.5" aria-hidden="true" />
                <span className="max-w-32 truncate font-medium">
                  {f.fileName}
                </span>
                {f.fileSize ? (
                  <span className="text-muted-foreground">
                    {formatFileSize(f.fileSize)}
                  </span>
                ) : null}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Сообщения */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        <ul className="mx-auto flex w-full max-w-3xl flex-col gap-3">
          {visibleMessages.map((m) => (
            <li
              key={m.id}
              className={`flex flex-col ${
                m.direction === 'outgoing' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.direction === 'outgoing'
                    ? 'rounded-br-md bg-primary/15 text-foreground'
                    : 'rounded-bl-md bg-card text-card-foreground'
                }`}
              >
                <p className="whitespace-pre-wrap">{m.content}</p>
              </div>
              <div className="mt-1 flex items-center gap-1.5 px-2 text-[11px] text-muted-foreground">
                {m.isAiGenerated && (
                  <span className="font-semibold text-primary">AI</span>
                )}
                <span>{formatRelativeTime(m.createdAt)}</span>
                {m.direction === 'outgoing' && m.status === 'approved' && (
                  <span>· не доставлено в TG</span>
                )}
              </div>
            </li>
          ))}
        </ul>
        <div ref={bottomRef} />
      </div>

      {/* Панель черновика / ввода */}
      <div className="mx-auto w-full max-w-3xl p-4 pt-2">
        {draft ? (
          <div className="flex flex-col gap-4 rounded-2xl bg-card p-5">
            <div className="flex items-center gap-2">
              <NvidiaIcon className="size-4 text-primary" />
              <span className="text-sm font-semibold text-primary">
                AI-черновик
              </span>
              <span className="text-xs text-muted-foreground">
                проверьте перед отправкой
              </span>
            </div>
            <Textarea
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              rows={4}
              className="rounded-xl border-transparent bg-secondary px-4 py-3 text-sm leading-relaxed"
              aria-label="Текст черновика"
            />
            <div className="flex gap-2">
              <Button
                onClick={handleApprove}
                disabled={pending || !draftText.trim()}
                className="h-11 flex-1 gap-1.5 rounded-full font-semibold"
              >
                <CheckCheck className="size-4" aria-hidden="true" />
                Одобрить и отправить
              </Button>
              <Button
                variant="secondary"
                onClick={handleReject}
                disabled={pending}
                aria-label="Отклонить черновик"
                className="size-11 rounded-full"
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {aiError && (
              <p
                role="alert"
                className="rounded-2xl bg-destructive/10 px-4 py-3 text-xs leading-relaxed text-destructive"
              >
                {aiError}
              </p>
            )}
            <Button
              variant="secondary"
              onClick={handleGenerate}
              disabled={generating || pending}
              className="h-11 w-full gap-2 rounded-full font-semibold text-primary"
            >
              <NvidiaIcon className="size-4" />
              {generating ? 'Nemotron пишет ответ...' : 'Сгенерировать ответ'}
            </Button>
            <div className="flex items-end gap-2">
              <Textarea
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === 'Enter' &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing &&
                    e.keyCode !== 229
                  ) {
                    e.preventDefault()
                    handleManualSend()
                  }
                }}
                rows={1}
                placeholder="Или напишите сами..."
                className="min-h-11 resize-none rounded-2xl border-transparent bg-card px-4 py-3 text-sm"
                aria-label="Сообщение клиенту"
              />
              <Button
                size="icon"
                onClick={handleManualSend}
                disabled={pending || !manualText.trim()}
                aria-label="Отправить"
                className="size-11 shrink-0 rounded-full"
              >
                <SendHorizontal className="size-4" />
              </Button>
            </div>
            {!conversation.clientTelegramId && (
              <p className="px-2 text-[11px] text-muted-foreground">
                Клиент ещё не написал боту — сообщения сохранятся, но не уйдут в
                TG
              </p>
            )}
          </div>
        )}
      </div>
    </main>
  )
}
