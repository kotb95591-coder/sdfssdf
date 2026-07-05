'use client'

import { saveProfile } from '@/app/actions/data'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { KeyRound } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

// Онбординг: пользователь вводит свой бесплатный API-ключ OpenRouter.
// AI (NVIDIA Nemotron 3 Ultra) работает только с этим ключом.
export function ApiKeySetup() {
  const router = useRouter()
  const [key, setKey] = useState('')
  const [saving, startSaving] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const handleSave = () => {
    const trimmed = key.trim()
    if (!trimmed.startsWith('sk-or-')) {
      setError('Ключ должен начинаться с sk-or-. Скопируйте его целиком.')
      return
    }
    setError(null)
    startSaving(async () => {
      await saveProfile({ openrouterKey: trimmed })
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-5 rounded-2xl bg-card p-6">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-primary/15">
          <KeyRound className="size-5 text-primary" aria-hidden="true" />
        </span>
        <div className="flex flex-col">
          <h2 className="text-base font-bold leading-tight">
            Подключите нейронку
          </h2>
          <p className="text-xs text-muted-foreground">
            бесплатно, займёт минуту
          </p>
        </div>
      </div>

      <ol className="flex flex-col gap-3">
        <li className="flex items-start gap-3 rounded-xl bg-secondary p-4">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
            1
          </span>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Зарегистрируйтесь на{' '}
            <a
              href="https://openrouter.ai/keys"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-foreground underline underline-offset-2"
            >
              openrouter.ai/keys
            </a>{' '}
            и создайте ключ (Create Key)
          </p>
        </li>
        <li className="flex items-start gap-3 rounded-xl bg-secondary p-4">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
            2
          </span>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Вставьте ключ ниже. Работает бесплатная модель{' '}
            <span className="font-medium text-foreground">
              NVIDIA Nemotron 3 Ultra
            </span>{' '}
            — платить не нужно
          </p>
        </li>
      </ol>

      <div className="flex flex-col gap-2">
        <Label
          htmlFor="or-key"
          className="text-sm font-medium text-muted-foreground"
        >
          API-ключ OpenRouter
        </Label>
        <Input
          id="or-key"
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="sk-or-v1-..."
          autoComplete="off"
          className="h-11 rounded-xl border-transparent bg-secondary px-4 font-mono text-sm"
        />
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>

      <Button
        onClick={handleSave}
        disabled={saving || key.trim().length === 0}
        className="h-12 rounded-xl text-sm font-semibold"
      >
        {saving ? 'Сохраняю...' : 'Подключить'}
      </Button>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Ключ хранится только в вашем профиле и используется для генерации
        откликов и ответов от вашего имени.
      </p>
    </div>
  )
}
