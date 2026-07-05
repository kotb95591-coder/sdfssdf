'use client'

import { saveProfile } from '@/app/actions/data'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ArrowLeft, Check } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

type Profile = {
  about: string | null
  services: string | null
  pricing: string | null
  tone: string | null
  openrouterKey: string | null
} | null

const FIELDS = [
  {
    key: 'about' as const,
    label: 'Обо мне',
    hint: 'Кто ты, опыт, чем занимаешься',
    placeholder:
      'Фронтенд-разработчик, 3 года опыта. Делаю сайты и веб-приложения на Next.js и React.',
  },
  {
    key: 'services' as const,
    label: 'Услуги и навыки',
    hint: 'Что умеешь и предлагаешь клиентам',
    placeholder:
      'Лендинги, интернет-магазины, Telegram-боты, интеграции с CRM. Стек: Next.js, React, Tailwind, Node.js.',
  },
  {
    key: 'pricing' as const,
    label: 'Цены и условия',
    hint: 'AI будет называть только эти цены, ничего не выдумает',
    placeholder:
      'Лендинг — от 25 000 ₽, срок 5-7 дней. Бот — от 35 000 ₽. Предоплата 50%. Правки после сдачи — 2 круга бесплатно.',
  },
  {
    key: 'tone' as const,
    label: 'Стиль общения',
    hint: 'Как AI должен звучать от твоего имени',
    placeholder:
      'Дружелюбно, но по делу. Без канцелярита. Короткие сообщения. Обращение на «вы».',
  },
]

export function ProfileForm({ profile }: { profile: Profile }) {
  const router = useRouter()
  const [saving, startSaving] = useTransition()
  const [saved, setSaved] = useState(false)
  const [values, setValues] = useState({
    about: profile?.about ?? '',
    services: profile?.services ?? '',
    pricing: profile?.pricing ?? '',
    tone: profile?.tone ?? '',
  })
  const [apiKey, setApiKey] = useState(profile?.openrouterKey ?? '')

  const handleSave = () => {
    setSaved(false)
    startSaving(async () => {
      await saveProfile({ ...values, openrouterKey: apiKey.trim() })
      setSaved(true)
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col">
      <header className="flex items-center gap-3 px-4 py-4">
        <Button
          variant="secondary"
          size="icon"
          aria-label="Назад"
          nativeButton={false}
          className="rounded-full"
          render={<Link href="/" />}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <div className="flex flex-col">
          <h1 className="text-base font-bold leading-none">Мой профиль</h1>
          <p className="mt-1 text-xs text-muted-foreground">память нейронки</p>
        </div>
      </header>

      <div className="flex flex-col gap-5 px-4 py-5">
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
          Заполни один раз — AI будет использовать это в каждом отклике и ответе
          клиентам: твои реальные навыки, цены и манеру общения.
        </p>

        <div className="flex flex-col gap-3 rounded-2xl bg-card p-5">
          <div className="flex flex-col gap-1">
            <Label htmlFor="openrouter-key" className="text-sm font-semibold">
              API-ключ OpenRouter
            </Label>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Бесплатный ключ с{' '}
              <a
                href="https://openrouter.ai/keys"
                target="_blank"
                rel="noopener noreferrer"
                className="text-foreground underline underline-offset-2"
              >
                openrouter.ai/keys
              </a>
              . Модель — NVIDIA Nemotron 3 Ultra (free)
            </p>
          </div>
          <Input
            id="openrouter-key"
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="sk-or-v1-..."
            autoComplete="off"
            className="h-11 rounded-xl border-transparent bg-secondary px-4 font-mono text-sm"
          />
        </div>

        {FIELDS.map((f) => (
          <div key={f.key} className="flex flex-col gap-3 rounded-2xl bg-card p-5">
            <div className="flex flex-col gap-1">
              <Label htmlFor={f.key} className="text-sm font-semibold">
                {f.label}
              </Label>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {f.hint}
              </p>
            </div>
            <Textarea
              id={f.key}
              value={values[f.key]}
              onChange={(e) =>
                setValues((v) => ({ ...v, [f.key]: e.target.value }))
              }
              placeholder={f.placeholder}
              rows={3}
              className="rounded-xl border-transparent bg-secondary px-4 py-3 text-sm leading-relaxed"
            />
          </div>
        ))}

        <Button
          onClick={handleSave}
          disabled={saving}
          className="h-12 gap-1.5 rounded-full font-semibold"
        >
          {saved && !saving && <Check className="size-4" aria-hidden="true" />}
          {saving ? 'Сохраняю...' : saved ? 'Сохранено' : 'Сохранить'}
        </Button>
      </div>
    </div>
  )
}
