export const USER_ROLES = {
  ATTENDEE: "attendee",
  ORGANIZER: "organizer",
  SUPER_ADMIN: "super_admin",
  USER: "user",
} as const;

export type DashboardPath = "/admin" | "/dashboard";

export function dashboardPathForRole(
  role: string | null | undefined,
): DashboardPath | null {
  if (role === USER_ROLES.SUPER_ADMIN) return "/admin";
  if (role === USER_ROLES.ORGANIZER || role === USER_ROLES.USER) {
    return "/dashboard";
  }
  return null;
}
