'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { addAssignment, removeAssignment, updateAssignmentAllocation } from '@/app/projects/[id]/assignment-actions'
import type { Assignment, User } from '@/lib/types'

interface Props {
  projectId: string
  projectManager: Pick<User, 'id' | 'name' | 'role' | 'designation'> | null
  assignments: (Assignment & { user: Pick<User, 'id' | 'name' | 'role' | 'designation'> })[]
  users: Pick<User, 'id' | 'name' | 'role' | 'designation'>[]
  canManage: boolean
}

const ROLE_LABELS = ['Analyst', 'Consultant', 'QC Reviewer', 'Support', 'Data Team']

export default function AssignmentsSection({ projectId, projectManager, assignments, users, canManage }: Props) {
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ userId: '', roleLabel: '', allocationPct: 50 })
  const router = useRouter()

  // Exclude already-assigned users and the manager from the add dropdown
  const assignedUserIds = new Set([
    ...assignments.map(a => a.user_id),
    ...(projectManager ? [projectManager.id] : []),
  ])
  const availableUsers = users.filter(u => !assignedUserIds.has(u.id))

  async function handleAdd() {
    if (!form.userId) return
    setSaving(true)
    await addAssignment(projectId, form.userId, form.roleLabel, form.allocationPct, null, null)
    setForm({ userId: '', roleLabel: '', allocationPct: 50 })
    setShowForm(false)
    setSaving(false)
    router.refresh()
  }

  async function handleRemove(assignmentId: string) {
    await removeAssignment(assignmentId, projectId)
    router.refresh()
  }

  async function handleAllocationChange(assignmentId: string, value: number) {
    await updateAssignmentAllocation(assignmentId, projectId, value)
    router.refresh()
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Team Assignments</p>
        {canManage && !showForm && availableUsers.length > 0 && (
          <button
            onClick={() => setShowForm(true)}
            className="text-xs text-gray-500 hover:text-gray-900 border border-gray-200 rounded px-2 py-1 transition-colors"
          >
            + Add
          </button>
        )}
      </div>

      <div className="divide-y border rounded-lg overflow-hidden">
        {/* Permanent manager row */}
        {projectManager ? (
          <div className="flex items-center justify-between px-4 py-3 bg-gray-50">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium text-gray-900">{projectManager.name}</span>
              <span className="text-xs text-gray-400">Project Manager</span>
            </div>
            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-200 text-gray-600">
              Permanent
            </span>
          </div>
        ) : (
          <div className="px-4 py-3 bg-gray-50">
            <span className="text-xs text-gray-400 italic">No manager assigned</span>
          </div>
        )}

        {/* Other assigned members */}
        {assignments.map(a => (
          <AssignmentRow
            key={a.id}
            assignment={a}
            canManage={canManage}
            onRemove={() => handleRemove(a.id)}
            onAllocationChange={(val) => handleAllocationChange(a.id, val)}
          />
        ))}

        {/* Empty state (manager-only, no others) */}
        {assignments.length === 0 && !showForm && (
          <div className="px-4 py-3">
            <p className="text-xs text-gray-300 italic">No other members assigned</p>
          </div>
        )}
      </div>

      {/* Add form */}
      {showForm && (
        <div className="border rounded-lg p-4 bg-gray-50 space-y-3">
          <p className="text-xs font-medium text-gray-600">Add team member</p>
          <div className="space-y-3">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Member</label>
              <select
                value={form.userId}
                onChange={e => setForm(f => ({ ...f, userId: e.target.value }))}
                className="w-full border border-gray-200 rounded px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-gray-900"
              >
                <option value="">— Select —</option>
                {availableUsers.map(u => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.designation || u.role})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Role on Project</label>
              <input
                list="role-labels"
                value={form.roleLabel}
                onChange={e => setForm(f => ({ ...f, roleLabel: e.target.value }))}
                placeholder="e.g. Analyst"
                className="w-full border border-gray-200 rounded px-2.5 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-gray-900"
              />
              <datalist id="role-labels">
                {ROLE_LABELS.map(r => <option key={r} value={r} />)}
              </datalist>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Allocation %</label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={10}
                  value={form.allocationPct}
                  onChange={e => setForm(f => ({ ...f, allocationPct: Number(e.target.value) }))}
                  className="flex-1"
                />
                <span className="text-sm font-medium text-gray-700 w-10 text-right">{form.allocationPct}%</span>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleAdd}
              disabled={!form.userId || saving}
              className="text-xs px-3 py-1.5 bg-gray-900 text-white rounded hover:bg-gray-700 disabled:opacity-40 transition-colors"
            >
              {saving ? 'Adding...' : 'Add'}
            </button>
            <button
              onClick={() => setShowForm(false)}
              className="text-xs px-3 py-1.5 border border-gray-200 text-gray-600 rounded hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function AssignmentRow({
  assignment,
  canManage,
  onRemove,
  onAllocationChange,
}: {
  assignment: Assignment & { user: Pick<User, 'id' | 'name' | 'role' | 'designation'> }
  canManage: boolean
  onRemove: () => void
  onAllocationChange: (val: number) => void
}) {
  const [localPct, setLocalPct] = useState(assignment.allocation_pct)
  const [editing, setEditing] = useState(false)

  function handleBlur() {
    setEditing(false)
    if (localPct !== assignment.allocation_pct) {
      onAllocationChange(localPct)
    }
  }

  const allocationColor =
    localPct >= 80 ? 'bg-red-100 text-red-700' :
    localPct >= 50 ? 'bg-yellow-100 text-yellow-700' :
    'bg-green-100 text-green-700'

  return (
    <div className="flex items-center justify-between px-4 py-3 bg-white">
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium text-gray-900">{assignment.user.name}</span>
        <span className="text-xs text-gray-400">
          {assignment.role_label || (assignment.user.designation || assignment.user.role)}
        </span>
      </div>
      <div className="flex items-center gap-3">
        {canManage && editing ? (
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={10}
              max={100}
              step={10}
              value={localPct}
              onChange={e => setLocalPct(Number(e.target.value))}
              onBlur={handleBlur}
              className="w-24"
              autoFocus
            />
            <span className="text-xs font-medium text-gray-700 w-8">{localPct}%</span>
          </div>
        ) : (
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-medium ${canManage ? 'cursor-pointer hover:opacity-80' : ''} ${allocationColor}`}
            onClick={() => canManage && setEditing(true)}
            title={canManage ? 'Click to edit' : undefined}
          >
            {localPct}%
          </span>
        )}
        {canManage && (
          <button
            onClick={onRemove}
            className="text-xs text-gray-300 hover:text-red-500 transition-colors"
            title="Remove"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  )
}
