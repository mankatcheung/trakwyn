/** Account role for administrative access (JEF-196). */
export const USER_ROLES = ['user', 'admin'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export function isUserRole(value: string): value is UserRole {
  return value === 'user' || value === 'admin';
}
