import type { Role } from './permissions';

/** Visual identity for each demo role (presentation only, not part of the library). */
export const ROLE_THEME: Record<Role, { color: string; soft: string; initials: string; person: string }> = {
  admin: { color: '#1e3a8a', soft: '#dbe4ff', initials: 'AD', person: 'Ava · Workspace owner' },
  editor: { color: '#2563eb', soft: '#dbeafe', initials: 'ED', person: 'Eli · Content editor' },
  support: { color: '#0e7490', soft: '#cffafe', initials: 'SU', person: 'Sam · Support desk' },
  guest: { color: '#64748b', soft: '#e2e8f0', initials: 'GU', person: 'Anonymous · share link' },
};
