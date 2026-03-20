'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function createEmployee(data: {
  name: string
  email: string
  role: string
  designation: string
  team: string
  reports_to: string | null
  capacity_hours: number
}) {
  const admin = createAdminClient()

  // Generate a temporary password
  const tempPassword = Math.random().toString(36).slice(-10) + 'A1!'

  // Create auth user
  const { data: authData, error: authError } = await admin.auth.admin.createUser({
    email: data.email,
    password: tempPassword,
    email_confirm: true,
    user_metadata: { name: data.name, role: data.role },
  })

  if (authError) return { error: authError.message }

  // Update the profile row created by the trigger with full details
  const { error: profileError } = await admin
    .from('users')
    .update({
      name:           data.name,
      role:           data.role,
      designation:    data.designation,
      team:           data.team,
      reports_to:     data.reports_to || null,
      capacity_hours: data.capacity_hours,
    })
    .eq('id', authData.user.id)

  if (profileError) return { error: profileError.message }

  revalidatePath('/employees')
  revalidatePath('/team')
  return { success: true, tempPassword }
}

export async function updateEmployee(userId: string, data: {
  name: string
  role: string
  designation: string
  team: string
  reports_to: string | null
  capacity_hours: number
}) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('users')
    .update({
      name:           data.name,
      role:           data.role,
      designation:    data.designation,
      team:           data.team,
      reports_to:     data.reports_to || null,
      capacity_hours: data.capacity_hours,
    })
    .eq('id', userId)

  if (error) return { error: error.message }
  revalidatePath('/employees')
  revalidatePath('/team')
  revalidatePath('/staffing')
  return { success: true }
}

export async function removeEmployee(userId: string) {
  const admin = createAdminClient()
  const { error } = await admin.auth.admin.deleteUser(userId)
  if (error) return { error: error.message }
  revalidatePath('/employees')
  revalidatePath('/team')
  revalidatePath('/staffing')
  return { success: true }
}
