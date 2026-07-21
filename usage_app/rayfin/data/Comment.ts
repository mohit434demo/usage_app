import {
  authenticated,
  date,
  entity,
  text,
  uuid,
} from '@microsoft/rayfin-core';

/**
 * A team comment attached to a report — the collaborative layer on top of the
 * governance workflow (flag / mark-for-deletion). Where {@link GovernanceAction}
 * records a single decision per report, comments are an append-only thread so a
 * team can discuss *why* a report is inactive, a duplicate, or a keep.
 *
 * Comments are team-wide shared state (every signed-in user sees the same
 * thread), so the entity is readable/writable by any authenticated principal —
 * the same policy the rest of the estate uses. `reportId` is the `Report.id`
 * the comment belongs to; a report with no discussion simply has no rows here.
 */
@entity()
@authenticated('*')
export class Comment {
  @uuid() id!: string;
  /** The `Report.id` this comment belongs to. */
  @text({ max: 80 }) reportId!: string;
  /** Body of the comment. */
  @text({ max: 2000 }) body!: string;
  /** Display name of the author, captured at post time. */
  @text({ max: 200 }) authorName!: string;
  /** Email of the author, captured at post time. */
  @text({ max: 200 }) authorEmail!: string;
  @date() createdAt!: Date;
}
