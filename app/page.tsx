import { getConversations, getLeads, getProfile } from '@/app/actions/data'
import { Dashboard } from '@/components/dashboard'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export default async function HomePage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')

  const [conversations, leads, userProfile] = await Promise.all([
    getConversations(),
    getLeads(),
    getProfile(),
  ])

  return (
    <Dashboard
      userName={session.user.name}
      conversations={conversations}
      leads={leads}
      hasApiKey={Boolean(userProfile?.openrouterKey)}
      agentSettings={{
        hasBotToken: Boolean(userProfile?.telegramBotToken),
        agentEnabled: Boolean(userProfile?.agentEnabled),
        agentChats: userProfile?.agentChats ?? '',
      }}
    />
  )
}
