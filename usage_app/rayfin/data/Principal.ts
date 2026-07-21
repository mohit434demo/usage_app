import { authenticated, boolean, entity, set, text, uuid } from '@microsoft/rayfin-core';

/**
 * A user, group, service principal, or guest that has some access to the
 * estate — either at the workspace level or on a specific report. Powers the
 * Access matrix and its over-share / orphan risk analysis.
 *
 * Shared estate metadata (readable/writable by any authenticated principal),
 * the same policy as {@link Report} and {@link Connection}. `principalId` is the
 * stable id used to join to {@link AccessGrant.principalRef}; `external` marks a
 * principal from outside the tenant (guest), which the risk panel highlights.
 */
@entity()
@authenticated('*')
export class Principal {
  @uuid() id!: string;
  /** Stable id joined to `AccessGrant.principalRef`. */
  @text({ max: 150 }) principalId!: string;
  @text({ max: 200 }) displayName!: string;
  @set('user', 'group', 'servicePrincipal', 'guest')
  kind!: 'user' | 'group' | 'servicePrincipal' | 'guest';
  @text({ max: 200 }) email!: string;
  /** True when the principal is external to the tenant (guest). */
  @boolean() external!: boolean;
}
