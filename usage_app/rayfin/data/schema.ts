import type { AccessGrant } from './AccessGrant.js';
import type { Connection } from './Connection.js';
import type { GovernanceAction } from './GovernanceAction.js';
import type { Principal } from './Principal.js';
import type { Report } from './Report.js';

/**
 * Binds entity names to their classes so `RayfinClient` can expose typed
 * GraphQL proxies at `client.data.<Entity>`.
 */
export type AppSchema = {
  Report: Report;
  Connection: Connection;
  GovernanceAction: GovernanceAction;
  Principal: Principal;
  AccessGrant: AccessGrant;
};
