import type { Role } from './permissions';

/** Visual identity for each demo role (presentation only, not part of the library). */
export const ROLE_THEME: Record<Role, { color: string; soft: string; initials: string; person: string }> = {
  admin: { color: '#7c3aed', soft: '#ede9fe', initials: 'AD', person: 'Ava · Workspace owner' },
  editor: { color: '#0f766e', soft: '#ccfbf1', initials: 'ED', person: 'Eli · Content editor' },
  support: { color: '#c2410c', soft: '#ffedd5', initials: 'SU', person: 'Sam · Support desk' },
  guest: { color: '#475569', soft: '#e2e8f0', initials: 'GU', person: 'Anonymous · share link' },
};
