export type RolePermissionSnapshot = {
  id: string
  name: string
  featureCodes: readonly string[]
}

export function sameFeatureCodes(a: Iterable<string>, b: Iterable<string>): boolean {
  const left = a instanceof Set ? a : new Set(a)
  const right = b instanceof Set ? b : new Set(b)
  if (left.size !== right.size) return false
  for (const code of left) {
    if (!right.has(code)) return false
  }
  return true
}

export function dirtyRoles(
  saved: readonly RolePermissionSnapshot[],
  draft: Record<string, ReadonlySet<string>>,
): RolePermissionSnapshot[] {
  return saved.filter((role) => {
    const next = draft[role.id]
    return next != null && !sameFeatureCodes(role.featureCodes, next)
  })
}

export function rolesLosingPermissions(
  saved: readonly RolePermissionSnapshot[],
  draft: Record<string, ReadonlySet<string>>,
): RolePermissionSnapshot[] {
  return saved.filter((role) => {
    const next = draft[role.id]
    return next != null && role.featureCodes.some((code) => !next.has(code))
  })
}
