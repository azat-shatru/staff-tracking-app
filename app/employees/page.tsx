import { createClient } from '@/lib/supabase/server'
import { logout } from '@/app/login/actions'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { getPermissions } from '@/lib/permissions'
import EmployeeList from '@/components/features/EmployeeList'
import type { Role } from '@/lib/types'

export default async function EmployeesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: currentUser } = await supabase
    .from('users')
    .select('role, name')
    .eq('id', user!.id)
    .single()

  const perms = getPermissions(currentUser?.role as Role | undefined)

  const { data: allUsers } = await supabase
    .from('users')
    .select('id, name, email, role, designation, team, reports_to, capacity_hours')
    .order('name')

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="text-sm text-gray-500 hover:text-gray-900">← Dashboard</Link>
          <span className="text-gray-300">/</span>
          <h1 className="text-lg font-semibold text-gray-900">Employees</h1>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-500">
            {currentUser?.name ?? user?.email}
            <span className="ml-1.5 px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded text-xs capitalize">
              {currentUser?.role}
            </span>
          </span>
          <form action={logout}>
            <Button variant="outline" size="sm" type="submit">Sign out</Button>
          </form>
        </div>
      </header>

      <main className="p-6">
        <div className="max-w-5xl mx-auto">
          <div className="mb-5">
            <h2 className="text-xl font-semibold text-gray-900">Team Directory</h2>
            <p className="text-sm text-gray-500 mt-0.5">{(allUsers ?? []).length} employees</p>
          </div>
          <EmployeeList
            users={allUsers ?? []}
            currentUserId={user!.id}
            canManage={perms.canManageEmployees}
          />
        </div>
      </main>
    </div>
  )
}
