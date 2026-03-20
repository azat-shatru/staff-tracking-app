import type { Role } from './types'

export function getPermissions(role: Role | undefined) {
  return {
    canCreateProject:    role === 'manager',
    canManagePoc:        role === 'manager',
    canTransitionStage:  role === 'manager' || role === 'consultant',
    canRemoveStage:      role === 'manager',
    canEditNotes:        role === 'manager' || role === 'consultant' || role === 'analyst',
    canToggleMilestone:  role === 'manager' || role === 'consultant' || role === 'analyst',
    canViewAllProjects:  role === 'manager' || role === 'consultant' || role === 'director' || role === 'executive',
    canManageEmployees:  role === 'manager' || role === 'director' || role === 'executive',
    isReadOnly:          role === 'director',
  }
}
