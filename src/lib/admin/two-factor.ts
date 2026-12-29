/**
 * Whether staff must enter the 6-digit authenticator code. Always yes, except on staging:
 * docker-compose.yml sets ADMIN_2FA_OPTIONAL=true for the app-staging service only, so testers
 * sign in with email and password there (Pikfusion's request, docs/decisions.md 2026-12-29).
 * The production app never sets it. Passwords are still required everywhere.
 */
export function twoFactorRequired(): boolean {
  return process.env.ADMIN_2FA_OPTIONAL !== "true";
}
