import { getBusinessStats } from '@/app/actions/stats'
import { StatsScreen } from '@/components/stats-screen'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export const metadata = { title: 'Статистика — LeadPilot' }

export default async function StatsPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')

  const stats = await getBusinessStats('all')

  return <StatsScreen initialStats={stats} />
}
