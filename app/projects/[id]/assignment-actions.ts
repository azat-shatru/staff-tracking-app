'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

function revalidateAll(projectId: string) {
  revalidatePath(`/projects/${projectId}`)
  revalidatePath('/team')
  revalidatePath('/staffing')
}

export async function addAssignment(
  projectId: string,
  userId: string,
  roleLabel: string,
  allocationPct: number,
  startDate: string | null,
  endDate: string | null
) {
  const supabase = await createClient()
  await supabase.from('assignments').insert({
    project_id: projectId,
    user_id: userId,
    role_label: roleLabel,
    allocation_pct: allocationPct,
    start_date: startDate || null,
    end_date: endDate || null,
  })
  revalidateAll(projectId)
}

export async function removeAssignment(assignmentId: string, projectId: string) {
  const supabase = await createClient()
  await supabase.from('assignments').delete().eq('id', assignmentId)
  revalidateAll(projectId)
}

export async function updateAssignmentAllocation(
  assignmentId: string,
  projectId: string,
  allocationPct: number
) {
  const supabase = await createClient()
  await supabase
    .from('assignments')
    .update({ allocation_pct: allocationPct })
    .eq('id', assignmentId)
  revalidateAll(projectId)
}
