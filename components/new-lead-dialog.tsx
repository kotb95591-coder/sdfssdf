'use client'

import { createLead } from '@/app/actions/data'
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
import { Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

export function NewLeadDialog() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    startTransition(async () => {
      await createLead({
        title: String(form.get('title')),
        description: String(form.get('description') || '') || undefined,
        budget: String(form.get('budget') || '') || undefined,
        clientName: String(form.get('clientName') || '') || undefined,
        clientContact: String(form.get('clientContact') || '') || undefined,
      })
      setOpen(false)
      router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="secondary"
            className="h-11 w-full gap-1.5 rounded-full font-semibold"
          />
        }
      >
        <Plus className="size-4" aria-hidden="true" />
        Добавить заказ
      </DialogTrigger>
      <DialogContent className="max-w-sm gap-5 p-6">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">Новый заказ</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="title" className="text-sm font-medium text-muted-foreground">
              Название
            </Label>
            <Input
              id="title"
              name="title"
              required
              placeholder="Лендинг для кофейни"
              className="h-11 rounded-xl border-transparent bg-secondary px-4"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label
              htmlFor="description"
              className="text-sm font-medium text-muted-foreground"
            >
              Описание
            </Label>
            <Textarea
              id="description"
              name="description"
              rows={3}
              placeholder="Что нужно сделать, требования..."
              className="rounded-xl border-transparent bg-secondary px-4 py-3 leading-relaxed"
            />
          </div>
          <div className="flex gap-4">
            <div className="flex flex-1 flex-col gap-2">
              <Label
                htmlFor="budget"
                className="text-sm font-medium text-muted-foreground"
              >
                Бюджет
              </Label>
              <Input
                id="budget"
                name="budget"
                placeholder="30 000 ₽"
                className="h-11 rounded-xl border-transparent bg-secondary px-4"
              />
            </div>
            <div className="flex flex-1 flex-col gap-2">
              <Label
                htmlFor="clientName"
                className="text-sm font-medium text-muted-foreground"
              >
                Имя клиента
              </Label>
              <Input
                id="clientName"
                name="clientName"
                placeholder="Анна"
                className="h-11 rounded-xl border-transparent bg-secondary px-4"
              />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label
              htmlFor="clientContact"
              className="text-sm font-medium text-muted-foreground"
            >
              Контакт (TG)
            </Label>
            <Input
              id="clientContact"
              name="clientContact"
              placeholder="@username"
              className="h-11 rounded-xl border-transparent bg-secondary px-4"
            />
          </div>
          <Button
            type="submit"
            disabled={pending}
            className="mt-1 h-12 rounded-xl text-sm font-semibold"
          >
            {pending ? 'Сохраняю...' : 'Добавить'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
