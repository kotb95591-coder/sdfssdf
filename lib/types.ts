import type {
  attachments,
  conversations,
  leads,
  messages,
} from '@/lib/db/schema'
import type { InferSelectModel } from 'drizzle-orm'

export type Lead = InferSelectModel<typeof leads>
export type Conversation = InferSelectModel<typeof conversations>
export type Message = InferSelectModel<typeof messages>
export type Attachment = InferSelectModel<typeof attachments>

export type ConversationWithMeta = Conversation & {
  lastMessage: Message | null
  draftCount: number
  unreadCount: number
}
