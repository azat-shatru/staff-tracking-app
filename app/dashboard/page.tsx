import { createClient } from '@/lib/supabase/server'
import { logout } from '@/app/login/actions'
import { Button } from '@/components/ui/button'
import NewProjectModal from '@/components/features/NewProjectModal'
import Link from 'next/link'
import { getPermissions } from '@/lib/permissions'
import type { Project, Role } from '@/lib/types'

const STATUS_STYLES: Record<string, string> = {
  active:   'bg-green-100 text-green-700',
  on_hold:  'bg-yellow-100 text-yellow-700',
  complete: 'bg-blue-100 text-blue-700',
  archived: 'bg-gray-100 text-gray-500',
}

function formatDate(date: string | null) {
  if (!date) return '—'
  return new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

type EfficiencyStatus =
  | { label: 'On Track';         style: string }
  | { label: 'At Risk';          style: string }
  | { label: 'Overdue';          style: string }
  | { label: 'Delivered On Time'; style: string }
  | { label: 'Delivered Late';   style: string }
  | null

function getEfficiency(
  project: Project,
  reportingCompletedAt: string | null
): EfficiencyStatus {
  if (!project.target_delivery_date) return null

  const target = new Date(project.target_delivery_date)
  const today  = new Date()
  today.setHours(0, 0, 0, 0)

  // Completed project — compare reporting completion to target
  if (project.status === 'complete' || project.status === 'archived') {
    if (!reportingCompletedAt) return null
    const completed = new Date(reportingCompletedAt)
    return completed <= target
      ? { label: 'Delivered On Time', style: 'bg-green-100 text-green-700' }
      : { label: 'Delivered Late',    style: 'bg-red-100 text-red-700' }
  }

  // Active / on_hold — compare today to target
  const daysLeft = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  if (daysLeft < 0)  return { label: 'Overdue',  style: 'bg-red-100 text-red-700' }
  if (daysLeft <= 7) return { label: 'At Risk',   style: 'bg-orange-100 text-orange-700' }
  return               { label: 'On Track',       style: 'bg-emerald-100 text-emerald-700' }
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: currentUser } = await supabase
    .from('users')
    .select('role, name')
    .eq('id', user!.id)
    .single()

  const perms = getPermissions(currentUser?.role as Role | undefined)

  const [
    { data: projects },
    { data: allUsers },
    { data: reportingStages },
  ] = await Promise.all([
    supabase.from('projects').select('*').order('created_at', { ascending: false }),
    supabase.from('users').select('id, name, role, designation').order('name'),
    supabase
      .from('project_stages')
      .select('project_id, completed_at')
      .eq('stage', 'reporting')
      .eq('status', 'complete'),
  ])

  // Map project_id → reporting completed_at
  const reportingDoneAt: Record<string, string> = Object.fromEntries(
    (reportingStages ?? []).map((s: { project_id: string; completed_at: string | null }) => [
      s.project_id,
      s.completed_at ?? '',
    ])
  )

  // Overall efficiency rate (completed projects only)
  const completedProjects = (projects ?? []).filter(
    (p: Project) => (p.status === 'complete' || p.status === 'archived') && p.target_delivery_date
  )
  const onTimeCount = completedProjects.filter((p: Project) => {
    const eff = getEfficiency(p, reportingDoneAt[p.id] ?? null)
    return eff?.label === 'Delivered On Time'
  }).length
  const efficiencyRate = completedProjects.length > 0
    ? Math.round((onTimeCount / completedProjects.length) * 100)
    : null

  const activeProjects  = (projects ?? []).filter((p: Project) => p.status === 'active').length
  const overdueProjects = (projects ?? []).filter((p: Project) => {
    const eff = getEfficiency(p, reportingDoneAt[p.id] ?? null)
    return eff?.label === 'Overdue'
  }).length

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <h1 className="text-lg font-semibold text-gray-900">Staff Tracker</h1>
          {perms.canViewAllProjects && (
            <>
              <Link href="/staffing" className="text-sm text-gray-500 hover:text-gray-900 transition-colors">
                Staffing Matrix
              </Link>
              <Link href="/team" className="text-sm text-gray-500 hover:text-gray-900 transition-colors">
                Team Overview
              </Link>
              <Link href="/employees" className="text-sm text-gray-500 hover:text-gray-900 transition-colors">
                Employees
              </Link>
            </>
          )}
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
        <div className="max-w-5xl mx-auto space-y-5">

          {/* Efficiency summary cards */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white rounded-lg border p-4">
              <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Active Projects</p>
              <p className="text-2xl font-semibold text-gray-900">{activeProjects}</p>
            </div>
            <div className="bg-white rounded-lg border p-4">
              <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Overdue</p>
              <p className={`text-2xl font-semibold ${overdueProjects > 0 ? 'text-red-600' : 'text-gray-900'}`}>
                {overdueProjects}
              </p>
            </div>
            <div className="bg-white rounded-lg border p-4">
              <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">On-Time Delivery Rate</p>
              {efficiencyRate !== null ? (
                <p className={`text-2xl font-semibold ${efficiencyRate >= 80 ? 'text-green-600' : efficiencyRate >= 60 ? 'text-yellow-600' : 'text-red-600'}`}>
                  {efficiencyRate}%
                </p>
              ) : (
                <p className="text-2xl font-semibold text-gray-300">—</p>
              )}
              {completedProjects.length > 0 && (
                <p className="text-xs text-gray-400 mt-0.5">{onTimeCount} of {completedProjects.length} completed on time</p>
              )}
            </div>
          </div>

          {/* Projects list */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xl font-semibold text-gray-900">Projects</h2>
              {perms.canCreateProject && <NewProjectModal users={allUsers ?? []} />}
            </div>

            {!projects || projects.length === 0 ? (
              <div className="bg-white rounded-lg border p-12 text-center text-gray-400">
                <p className="text-sm">No projects yet. Create your first project to get started.</p>
              </div>
            ) : (
              <div className="bg-white rounded-lg border divide-y">
                {(projects as Project[]).map(project => {
                  const eff = getEfficiency(project, reportingDoneAt[project.id] ?? null)
                  return (
                    <Link
                      key={project.id}
                      href={`/projects/${project.id}`}
                      className="flex items-center justify-between px-5 py-4 hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex flex-col gap-1">
                        <span className="font-medium text-gray-900">{project.name}</span>
                        <span className="text-sm text-gray-500">{project.client} · {project.project_type}</span>
                      </div>
                      <div className="flex items-center gap-3 text-sm text-gray-500">
                        <span className="text-xs">Kickoff: {formatDate(project.kickoff_date)}</span>
                        <span className="text-xs">Delivery: {formatDate(project.target_delivery_date)}</span>
                        {eff && (
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${eff.style}`}>
                            {eff.label}
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[project.status]}`}>
                          {project.status.replace('_', ' ')}
                        </span>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>

        </div>
      </main>
    </div>
  )
}
