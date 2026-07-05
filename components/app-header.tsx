'use client'

import { TelegramSettings } from '@/components/telegram-settings'
import { authClient } from '@/lib/auth-client'
import { Button } from '@/components/ui/button'
import { ChartNoAxesColumn, LogOut, UserRound } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

type AgentSettings = {
  hasBotToken: boolean
  agentEnabled: boolean
  agentChats: string
}

export function AppHeader({
  userName,
  agentSettings,
}: {
  userName: string
  agentSettings: AgentSettings
}) {
  const router = useRouter()

  const handleSignOut = async () => {
    await authClient.signOut()
    router.push('/sign-in')
    router.refresh()
  }

  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 lg:px-8">
      <div className="flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
          LP
        </div>
        <div className="flex flex-col">
          <span className="text-base font-bold leading-none tracking-tight">
            LeadPilot
          </span>
          <span className="mt-1 text-xs text-muted-foreground">{userName}</span>
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          variant="secondary"
          size="icon"
          aria-label="Статистика бизнеса"
          nativeButton={false}
          className="rounded-full"
          render={<Link href="/stats" />}
        >
          <ChartNoAxesColumn className="size-4" />
        </Button>
        <Button
          variant="secondary"
          size="icon"
          aria-label="Мой профиль"
          nativeButton={false}
          className="rounded-full"
          render={<Link href="/profile" />}
        >
          <UserRound className="size-4" />
        </Button>
        <TelegramSettings settings={agentSettings} />
        <Button
          variant="secondary"
          size="icon"
          className="rounded-full"
          onClick={handleSignOut}
          aria-label="Выйти"
        >
          <LogOut className="size-4" />
        </Button>
      </div>
    </header>
  )
}
