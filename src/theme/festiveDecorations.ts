/**
 * Seasonal chrome decorations (Christmas).
 *
 * Kill switches (either turns decorations off):
 * 1. Public env `VITE_FESTIVE_DECORATIONS`:
 *    - unset / "auto" → only during the season window
 *    - "true" / "1"   → force on (preview / early rollout)
 *    - "false" / "0"  → force off for the whole deploy
 * 2. User preference `festiveDecorations` (Apariencia) — local, per browser
 */

const SEASON_START_MONTH = 12 // December
const SEASON_START_DAY = 1
const SEASON_END_MONTH = 1 // January (Epiphany week, common in LatAm)
const SEASON_END_DAY = 6

function readEnvFlag(): 'auto' | 'on' | 'off' {
  const raw = (import.meta.env.VITE_FESTIVE_DECORATIONS as string | undefined)?.trim().toLowerCase()
  if (raw === 'false' || raw === '0' || raw === 'off') return 'off'
  if (raw === 'true' || raw === '1' || raw === 'on') return 'on'
  return 'auto'
}

/** True when the calendar is inside the festive window (local timezone). */
export function isFestiveSeason(now = new Date()): boolean {
  const month = now.getMonth() + 1
  const day = now.getDate()
  if (month === SEASON_START_MONTH && day >= SEASON_START_DAY) return true
  if (month === SEASON_END_MONTH && day <= SEASON_END_DAY) return true
  return false
}

/** Deploy allows festive UI (not force-off). Used to show the Apariencia toggle. */
export function isFestiveDecorationsOffered(now = new Date()): boolean {
  const flag = readEnvFlag()
  if (flag === 'off') return false
  if (flag === 'on') return true
  return isFestiveSeason(now)
}

/** Final paint decision: env + season + user preference. */
export function shouldShowFestiveDecorations(
  userEnabled: boolean,
  now = new Date(),
): boolean {
  if (!userEnabled) return false
  return isFestiveDecorationsOffered(now)
}

export const FESTIVE_SEASON_ATTR = 'christmas'
