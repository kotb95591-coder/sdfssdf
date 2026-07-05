import { getProfile } from '@/app/actions/data'
import { ProfileForm } from '@/components/profile-form'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export default async function ProfilePage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')

  const profile = await getProfile()

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-lg flex-col bg-background lg:max-w-2xl">
      <ProfileForm profile={profile} />
    </main>
  )
}
