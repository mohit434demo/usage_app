import { authenticated, entity, set, text, uuid } from '@microsoft/rayfin-core';

/**
 * The effective access a principal has, either at the workspace level
 * (`reportId` empty) or on a specific report. `source` records where the access
 * comes from so the object-level view can explain "how they got it", and lets
 * the analytics flag item-only shares — a grant on a single report where the
 * principal has no workspace role (an over-share / orphan risk).
 *
 * Shared estate metadata — readable/writable by any authenticated principal.
 */
@entity()
@authenticated('*')
export class AccessGrant {
  @uuid() id!: string;
  /** Workspace (by name) the grant applies to. */
  @text({ max: 200 }) workspace!: string;
  /**
   * The `Report.id` this grant is scoped to. Empty string means a
   * workspace-level grant (applies to every item in the workspace).
   */
  @text({ max: 80 }) reportId!: string;
  /** Joins to `Principal.principalId`. */
  @text({ max: 150 }) principalRef!: string;
  @set('owner', 'edit', 'view') accessLevel!: 'owner' | 'edit' | 'view';
  @set('workspaceRole', 'directShare', 'group', 'orgLink', 'itemOwner')
  source!: 'workspaceRole' | 'directShare' | 'group' | 'orgLink' | 'itemOwner';
  /** Human-readable role name for workspace roles (Admin/Member/…). */
  @text({ max: 60 }) roleName!: string;
}
