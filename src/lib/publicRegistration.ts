/** Public tenant signup. Must stay off in production builds. */
export function isPublicRegistrationEnabled() {
  return import.meta.env.VITE_ALLOW_PUBLIC_REGISTRATION === 'true'
}
