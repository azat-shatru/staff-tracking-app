// ─── Stage ordering & labels ───────────────────────────────────────────────
export const STAGE_ORDER = [
  'kickoff', 'questionnaire', 'programming',
  'fielding', 'templating', 'analysis', 'reporting',
] as const

export const STAGE_LABELS: Record<string, string> = {
  kickoff: 'Kickoff', questionnaire: 'Questionnaire', programming: 'Programming',
  fielding: 'Fielding', templating: 'Templating', analysis: 'Analysis', reporting: 'Reporting',
}

// Default duration (weeks) per stage — total = 13 weeks
export const STAGE_WEEKS: Record<string, number> = {
  kickoff: 1, questionnaire: 2, programming: 1,
  fielding: 4, templating: 1, analysis: 2, reporting: 2,
}
export const TOTAL_DEFAULT_WEEKS = Object.values(STAGE_WEEKS).reduce((a, b) => a + b, 0) // 13

// Default hours/week per stage per role
// Adjust these defaults to match your team's real norms
export const STAGE_HOURS: Record<string, Record<string, number>> = {
  kickoff:       { analyst: 1,  consultant: 1,  manager: 1,  director: 1, executive: 1 },
  questionnaire: { analyst: 8,  consultant: 8,  manager: 8,  director: 8, executive: 8 },
  programming:   { analyst: 4,  consultant: 4,  manager: 4,  director: 4, executive: 4 },
  fielding:      { analyst: 2,  consultant: 2,  manager: 2,  director: 2, executive: 2 },
  templating:    { analyst: 3,  consultant: 3,  manager: 3,  director: 3, executive: 3 },
  analysis:      { analyst: 4,  consultant: 4,  manager: 4,  director: 4, executive: 4 },
  reporting:     { analyst: 10, consultant: 10, manager: 10, director: 10, executive: 10 },
}

export const CAPACITY_PER_WEEK = 40  // standard 40 h/week = 100 % utilization

// ─── Shared types ───────────────────────────────────────────────────────────
export type StageTimelineItem = {
  stage: string
  label: string
  status: 'pending' | 'in_progress' | 'blocked' | 'complete'
  estimatedStart: string   // YYYY-MM-DD
  estimatedEnd: string     // YYYY-MM-DD
  predictedHoursPerWeek: number
}

export type ProjectBreakdown = {
  projectId: string
  projectName: string
  projectStatus: string
  allocationPct: number
  roleLabel: string
  currentStage: string | null
  currentStageStatus: string | null
  predictedHoursThisWeek: number   // based on active stage
  actualHoursPeriod: number        // from weekly_hours
  stageTimeline: StageTimelineItem[]
  projectEndDate: string | null
}

export type UserUtilizationData = {
  userId: string
  name: string
  role: string
  designation: string
  actualHours: number          // logged in period
  capacityHours: number        // period capacity (weekCount × 40)
  predictedHoursPerWeek: number
  projects: ProjectBreakdown[]
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Monday of the week containing `d` */
export function weekStart(d: Date): Date {
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  const m = new Date(d)
  m.setDate(m.getDate() + diff)
  m.setHours(0, 0, 0, 0)
  return m
}

/** YYYY-MM-DD string */
export function toDateStr(d: Date): string {
  return d.toISOString().split('T')[0]
}

/** Get period start / end / week-count based on period key */
export function getPeriodBounds(period: string): { start: string; end: string; weekCount: number } {
  const today = new Date()
  if (period === 'month') {
    const start = new Date(today.getFullYear(), today.getMonth(), 1)
    const end   = new Date(today.getFullYear(), today.getMonth() + 1, 0)
    const weekCount = Math.ceil(end.getDate() / 7)
    return { start: toDateStr(start), end: toDateStr(end), weekCount }
  }
  if (period === 'year') {
    const start = new Date(today.getFullYear(), 0, 1)
    const end   = new Date(today.getFullYear(), 11, 31)
    return { start: toDateStr(start), end: toDateStr(end), weekCount: 52 }
  }
  // default: this week
  const start = weekStart(today)
  const end   = new Date(start)
  end.setDate(end.getDate() + 6)
  return { start: toDateStr(start), end: toDateStr(end), weekCount: 1 }
}

/**
 * Given project start/end and stages with their current status,
 * compute the estimated calendar window for every stage.
 */
export function buildStageTimeline(
  kickoffDate: string,
  endDate: string,
  stageStatuses: { stage: string; status: string }[],
  role: string,
  allocationPct: number
): StageTimelineItem[] {
  const start       = new Date(kickoffDate)
  const end         = new Date(endDate)
  const totalMs     = end.getTime() - start.getTime()
  const msPerWeek   = 7 * 24 * 60 * 60 * 1000

  let cursor = start.getTime()

  return STAGE_ORDER.map(stageName => {
    const proportion  = STAGE_WEEKS[stageName] / TOTAL_DEFAULT_WEEKS
    const stageMs     = totalMs * proportion
    const stageStart  = new Date(cursor)
    cursor += stageMs
    const stageEnd    = new Date(cursor)

    const statusRow = stageStatuses.find(s => s.stage === stageName)
    const status    = (statusRow?.status ?? 'pending') as StageTimelineItem['status']

    const baseHours = STAGE_HOURS[stageName]?.[role] ?? 4
    const predictedHoursPerWeek = +(baseHours * (allocationPct / 100)).toFixed(1)

    return {
      stage: stageName,
      label: STAGE_LABELS[stageName],
      status,
      estimatedStart: toDateStr(stageStart),
      estimatedEnd:   toDateStr(stageEnd),
      predictedHoursPerWeek,
    }
  })
}
