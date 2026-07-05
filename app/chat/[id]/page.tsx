import { getConversationDetail, markIncomingRead } from '@/app/actions/data'
import { ChatScreen } from '@/components/chat-screen'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'

export default async function ChatPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')

  const { id } = await params
  const conversationId = Number(id)
  if (Number.isNaN(conversationId)) notFound()

  const detail = await getConversationDetail(conversationId)
  if (!detail) notFound()

  await markIncomingRead(conversationId)

  return (
    <ChatScreen
      conversation={detail.conversation}
      messages={detail.messages}
      attachments={detail.attachments}
    />
  )
}
