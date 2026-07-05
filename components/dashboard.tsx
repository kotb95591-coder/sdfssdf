'use client'

import { seedDemoData } from '@/app/actions/data'
import { ApiKeySetup } from '@/components/api-key-setup'
import { AppHeader } from '@/components/app-header'
import { ConversationList } from '@/components/conversation-list'
import { LeadList } from '@/components/lead-list'
import { NewLeadDialog } from '@/components/new-lead-dialog'
import { Button } from '@/components/ui/button'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import type { ConversationWithMeta, Lead } from '@/lib/types'

export function Dashboard({
  userName,
  conversations,
  leads,
  hasApiKey,
  agentSettings,
}: {
  userName: string
  conversations: ConversationWithMeta[]
  leads: Lead[]
  hasApiKey: boolean
  agentSettings: {
    hasBotToken: boolean
    agentEnabled: boolean
    agentChats: string
  }
}) {
  const router = useRouter()
  const [seeding, startSeeding] = useTransition()
  const [tab, setTab] = useState<'chats' | 'leads'>('chats')

  const isEmpty = conversations.length === 0 && leads.length === 0
  const newLeadsCount = leads.filter((l) => l.status === 'new').length
  const hasChatActivity = conversations.some(
    (c) => c.draftCount > 0 || c.unreadCount > 0,
  )

  const handleSeed = () => {
    startSeeding(async () => {
      await seedDemoData()
      router.refresh()
    })
  }

  return (
    <main className="flex min-h-svh flex-col bg-background">
      <AppHeader userName={userName} agentSettings={agentSettings} />

      {!hasApiKey ? (
        <div className="flex flex-1 flex-col justify-center px-4 py-6">
          <div className="mx-auto w-full max-w-md">
            <ApiKeySetup />
          </div>
        </div>
      ) : isEmpty ? (
        <div className="flex flex-1 flex-col justify-center px-6">
          <div className="mx-auto w-full max-w-md">
            <h2 className="text-2xl font-bold leading-tight tracking-tight text-balance">
              Здесь будут заказы и переписка с клиентами
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
              Добавьте заказ вручную или загрузите демо-данные, чтобы посмотреть,
              как AI пишет отклики и ответы.
            </p>
            <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5">
              <Button
                onClick={handleSeed}
                disabled={seeding}
                className="h-12 rounded-full text-sm font-semibold"
              >
                {seeding ? 'Загружаю...' : 'Загрузить демо-данные'}
              </Button>
              <NewLeadDialog />
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Мобайл: табы. Десктоп (lg+): две колонки рядом */}
          <nav className="px-4 pt-4 lg:hidden" aria-label="Разделы">
            <div className="grid grid-cols-2 gap-1 rounded-full bg-card p-1">
              <button
                type="button"
                onClick={() => setTab('chats')}
                aria-current={tab === 'chats' ? 'page' : undefined}
                className={`flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-sm font-semibold transition-colors ${
                  tab === 'chats'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground'
                }`}
              >
                Диалоги
                {hasChatActivity && tab !== 'chats' && (
                  <span
                    className="size-2 rounded-full bg-primary"
                    aria-label="Есть новое"
                  />
                )}
              </button>
              <button
                type="button"
                onClick={() => setTab('leads')}
                aria-current={tab === 'leads' ? 'page' : undefined}
                className={`flex items-center justify-center gap-2 rounded-full px-3 py-2.5 text-sm font-semibold transition-colors ${
                  tab === 'leads'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground'
                }`}
              >
                Заказы
                {newLeadsCount > 0 && (
                  <span
                    className={`flex size-5 items-center justify-center rounded-full text-[11px] font-bold ${
                      tab === 'leads'
                        ? 'bg-primary-foreground/15 text-primary-foreground'
                        : 'bg-primary text-primary-foreground'
                    }`}
                  >
                    {newLeadsCount}
                  </span>
                )}
              </button>
            </div>
          </nav>

          {/* Мобайл: одна колонка по активному табу */}
          <div className="flex-1 px-4 py-4 lg:hidden">
            {tab === 'chats' ? (
              <ConversationList conversations={conversations} />
            ) : (
              <LeadList leads={leads} />
            )}
          </div>

          {/* Десктоп: обе колонки рядом */}
          <div className="hidden flex-1 lg:block">
            <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-8 px-8 py-8">
              <section aria-label="Диалоги" className="flex flex-col gap-4">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-bold">Диалоги</h2>
                  {hasChatActivity && (
                    <span
                      className="size-2 rounded-full bg-primary"
                      aria-label="Есть новое"
                    />
                  )}
                </div>
                <ConversationList conversations={conversations} />
              </section>
              <section aria-label="Заказы" className="flex flex-col gap-4">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-bold">Заказы</h2>
                  {newLeadsCount > 0 && (
                    <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      {newLeadsCount}
                    </span>
                  )}
                </div>
                <LeadList leads={leads} />
              </section>
            </div>
          </div>
        </>
      )}
    </main>
  )
}
