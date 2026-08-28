import { error, redirect } from '@sveltejs/kit';

import { ROLE } from '@cio/utils/constants';

/**
 * Role guards for the `(app)` area.
 *
 * `hooks.server.ts` only proves *a* session and an organization membership. Which
 * role may reach which page is a per-page decision, so it lives next to the page
 * rather than in a central list that drifts out of sync with the routes.
 *
 * Redirect rather than 403 for navigational guards: a teacher who lands on an
 * admin page took a wrong turn, and dropping them on their own home is kinder
 * than an error screen. Actions use `error()` instead — a form POST that should
 * not have been possible is a bug, not a wrong turn.
 */

export function isAdmin(roleId: number | null): boolean {
  return roleId === ROLE.ADMIN;
}

export function isTeacher(roleId: number | null): boolean {
  return roleId === ROLE.ADMIN || roleId === ROLE.TUTOR;
}

export function isStudent(roleId: number | null): boolean {
  return roleId === ROLE.STUDENT;
}

const HOME = '/app';

export function requireAdmin(locals: App.Locals): void {
  if (!isAdmin(locals.roleId)) redirect(303, HOME);
}

export function requireTeacher(locals: App.Locals): void {
  if (!isTeacher(locals.roleId)) redirect(303, HOME);
}

/** For form actions, where a wrong role means a forged request rather than a mistyped URL. */
export function assertAdmin(locals: App.Locals): void {
  if (!isAdmin(locals.roleId)) error(403, 'Action réservée aux administrateurs');
}

export function assertTeacher(locals: App.Locals): void {
  if (!isTeacher(locals.roleId)) error(403, "Action réservée à l'équipe pédagogique");
}
