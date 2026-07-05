'use client'

import { generateLeadPitch } from '@/app/actions/ai'
import { updateLeadStatus } from '@/app/actions/data'
import { NewLeadDialog } from '@/components/new-lead-dialog'
import { Button } from '@/components/ui/button'
import type { Lead } from '@/lib/types'
import { NvidiaIcon } from '@/components/nvidia-icon'
import { X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  new: { label: 'Новый', className: 'bg-primary/15 text-primary' },
  contacted: {
    label: 'Отклик отправлен',
    className: 'bg-warning/15 text-warning',
  },
  in_progress: {
    label: 'В работе',
    className: 'bg-success/15 text-success',
  },
  closed: { label: 'Закрыт', className: 'bg-muted text-muted-foreground' },
}

export function LeadList({ leads }: { leads: Lead[] }) {
  const router = useRouter()
  const [pendingId, setPendingId] = useState<number | null>(null)
  const [aiError, setAiError] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const handlePitch = (leadId: number) => {
    setPendingId(leadId)
    setAiError(null)
    startTransition(async () => {
      try {
        const result = await generateLeadPitch(leadId)
        if ('error' in result && result.error) {
          setAiError(result.error)
        } else if ('conversationId' in result) {
          router.push(`/chat/${result.conversationId}`)
        }
      } catch {
        setAiError('Не удалось сгенерировать отклик. Попробуйте ещё раз.')
      } finally {
        setPendingId(null)
      }
    })
  }

  const handleClose = (leadId: number) => {
    startTransition(async () => {
      await updateLeadStatus(leadId, 'closed')
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <NewLeadDialog />
      {aiError && (
        <p
          role="alert"
          className="rounded-2xl bg-destructive/10 px-4 py-3 text-xs leading-relaxed text-destructive"
        >
          {aiError}
        </p>
      )}

      {leads.length === 0 && (
        <div className="rounded-2xl bg-card px-6 py-10 text-center">
          <p className="text-sm font-semibold">Нет заказов</p>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Добавьте вручную или подключите автопоиск.
          </p>
        </div>
      )}

      <ul className="flex flex-col gap-3">
        {leads.map((lead) => {
          const status = STATUS_LABELS[lead.status] ?? STATUS_LABELS.new
          return (
            <li
              key={lead.id}
              className="flex flex-col gap-3.5 rounded-2xl bg-card p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-semibold leading-snug text-pretty">
                  {lead.title}
                </h3>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${status.className}`}
                >
                  {status.label}
                </span>
              </div>
              {lead.description && (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {lead.description}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {lead.budget && (
                  <span className="font-semibold text-foreground">
                    {lead.budget}
                  </span>
                )}
                {lead.clientName && <span>{lead.clientName}</span>}
                {lead.clientContact && <span>{lead.clientContact}</span>}
              </div>
              {lead.status !== 'closed' && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    className="h-10 flex-1 gap-1.5 rounded-full font-semibold"
                    onClick={() => handlePitch(lead.id)}
                    disabled={pendingId === lead.id}
                  >
                    <NvidiaIcon className="size-4" />
                    {pendingId === lead.id
                      ? 'AI пишет отклик...'
                      : lead.status === 'contacted'
                        ? 'Новый AI-отклик'
                        : 'AI-отклик'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="size-10 rounded-full"
                    onClick={() => handleClose(lead.id)}
                    aria-label="Закрыть заказ"
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
