'use client'

import { NvidiaIcon } from '@/components/nvidia-icon'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Bot, Loader2, Play, Power } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

type AgentSettings = {
  hasBotToken: boolean
  agentEnabled: boolean
  agentChats: string
}

export function TelegramSettings({ settings }: { settings: AgentSettings }) {
  const router = useRouter()
  const [token, setToken] = useState('')
  const [chats, setChats] = useState(settings.agentChats)
  const [enabled, setEnabled] = useState(settings.agentEnabled)
  const [connecting, setConnecting] = useState(false)
  const [running, setRunning] = useState(false)
  const [status, setStatus] = useState<string | null>(null)

  // Подключение бота: сохраняем токен + ставим вебхук
  const handleConnect = async () => {
    setConnecting(true)
    setStatus(null)
    try {
      const res = await fetch('/api/telegram/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Не удалось подключить бота')
      setStatus(
        data.warning
          ? `Бот @${data.botUsername} подключён, но есть нюанс: ${data.warning}`
          : `Бот @${data.botUsername} подключён. Клиенты могут писать ему, ответы появятся здесь.`,
      )
      setToken('')
      router.refresh()
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Ошибка подключения')
    } finally {
      setConnecting(false)
    }
  }

  // Вкл/выкл агента + сохранение списка чатов
  const handleToggleAgent = async () => {
    setStatus(null)
    const next = !enabled
    setEnabled(next)
    try {
      const res = await fetch('/api/agent/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: next, chats }),
      })
      if (!res.ok) throw new Error()
      setStatus(
        next
          ? 'Агент включён: будет писать в чаты 2 раза в день и отвечать клиентам.'
          : 'Агент выключен.',
      )
      router.refresh()
    } catch {
      setEnabled(!next)
      setStatus('Не удалось сохранить настройки агента')
    }
  }

  // Ручной запуск рассылки прямо сейчас
  const handleRunNow = async () => {
    setRunning(true)
    setStatus(null)
    try {
      // Перед запуском сохраняем актуальный список чатов
      await fetch('/api/agent/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled, chats }),
      })
      const res = await fetch('/api/agent/run', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Ошибка запуска')

      // sent/skipped/errors — массивы с сервера
      const sent: string[] = data.sent ?? []
      const skipped: string[] = data.skipped ?? []
      const errors: string[] = data.errors ?? []

      const parts: string[] = []
      if (sent.length > 0) {
        parts.push(`Отправлено в: ${sent.join(', ')}.`)
      }
      if (skipped.length > 0) {
        parts.push(`Лимит 2/день исчерпан: ${skipped.join(', ')}.`)
      }
      if (errors.length > 0) {
        parts.push(`Не получилось: ${errors.join('; ')}.`)
      }
      if (parts.length === 0) {
        parts.push('Нет чатов для рассылки. Добавьте @юзернеймы чатов ниже.')
      }
      setStatus(parts.join(' '))
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Ошибка запуска агента')
    } finally {
      setRunning(false)
    }
  }

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            variant="secondary"
            size="icon"
            aria-label="Telegram-агент"
            className={`relative rounded-full ${enabled ? 'text-primary' : ''}`}
          />
        }
      >
        <Bot className="size-4" />
        {enabled && (
          <span
            className="absolute right-0 top-0 size-2 rounded-full bg-success"
            aria-hidden="true"
          />
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[85svh] max-w-sm gap-5 overflow-y-auto p-6">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">Telegram-агент</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-5">
          {/* Шаг 1: токен бота */}
          <div className="flex flex-col gap-3 rounded-xl bg-secondary p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">
                {settings.hasBotToken ? 'Бот подключён' : 'Шаг 1. Подключите бота'}
              </span>
              {settings.hasBotToken && (
                <span className="rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success">
                  активен
                </span>
              )}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Создайте бота у @BotFather в Telegram и вставьте токен сюда.
              {settings.hasBotToken &&
                ' Можно вставить новый токен, чтобы сменить бота.'}
            </p>
            <Input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="123456789:AAF..."
              autoComplete="off"
              aria-label="Токен Telegram-бота"
              className="h-11 rounded-xl border-transparent bg-background px-4 font-mono text-sm"
            />
            <Button
              onClick={handleConnect}
              disabled={connecting || token.trim().length < 20}
              className="h-11 rounded-xl text-sm font-semibold"
            >
              {connecting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              {connecting ? 'Подключаю...' : 'Подключить бота'}
            </Button>
          </div>

          {/* Шаг 2: агент */}
          <div className="flex flex-col gap-3 rounded-xl bg-secondary p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <NvidiaIcon className="size-4 text-primary" />
                <span className="text-sm font-semibold">Шаг 2. AI-агент</span>
              </div>
              <Button
                variant={enabled ? 'default' : 'outline'}
                size="sm"
                onClick={handleToggleAgent}
                disabled={!settings.hasBotToken}
                className="h-8 rounded-full px-3 text-xs font-semibold"
              >
                <Power className="size-3.5" aria-hidden="true" />
                {enabled ? 'Включён' : 'Выключен'}
              </Button>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Агент сам отвечает клиентам, которые пишут боту, создаёт заказы из
              их сообщений и дважды в день отправляет поисковое сообщение в
              указанные чаты (бот должен быть добавлен в них как участник).
            </p>
            <div className="flex flex-col gap-2">
              <Label
                htmlFor="agent-chats"
                className="text-xs font-medium text-muted-foreground"
              >
                Чаты для поиска клиентов (@юзернейм или ID, по одному в строке)
              </Label>
              <Textarea
                id="agent-chats"
                value={chats}
                onChange={(e) => setChats(e.target.value)}
                rows={3}
                placeholder={'@freelance_chat\n@web_orders'}
                className="rounded-xl border-transparent bg-background px-4 py-3 font-mono text-sm leading-relaxed"
              />
            </div>
            <Button
              variant="outline"
              onClick={handleRunNow}
              disabled={running || !settings.hasBotToken || !enabled}
              className="h-11 rounded-xl bg-transparent text-sm font-semibold"
            >
              {running ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="size-4" aria-hidden="true" />
              )}
              {running ? 'Агент работает...' : 'Запустить рассылку сейчас'}
            </Button>
          </div>

          {status && (
            <p
              className="rounded-xl bg-secondary px-4 py-3 text-sm leading-relaxed text-foreground"
              role="status"
            >
              {status}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
