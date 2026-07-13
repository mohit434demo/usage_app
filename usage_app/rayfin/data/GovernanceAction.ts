import {
  authenticated,
  date,
  entity,
  set,
  text,
  uuid,
} from '@microsoft/rayfin-core';

/**
 * A governance decision on a report — flag for review or mark for deletion.
 *
 * Governance is a team-wide shared state (every signed-in user sees the same
 * flags), so it is readable/writable by any authenticated principal. Reports
 * with no decision simply have no row here. `reportId` is unique so each report
 * carries at most one active decision; clearing a decision deletes the row.
 */
@entity()
@authenticated('*')
export class GovernanceAction {
  @uuid() id!: string;
  /** The `Report.id` this decision applies to. */
  @text({ max: 80, unique: true }) reportId!: string;
  @set('flagged', 'marked-for-deletion')
  state!: 'flagged' | 'marked-for-deletion';
  /** Email/name of the principal who last set this decision. */
  @text({ max: 200 }) updatedBy!: string;
  @date() updatedAt!: Date;
}
