import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/primitives';
import { type Comment } from '@/data/types';
import { useAuth } from '@/hooks/AuthContext';
import { useAppState } from '@/state/AppState';

/**
 * Team discussion thread for a single report. Renders the existing comments
 * oldest-first and a composer to add a new one. Authors can delete their own
 * comments. Backed by the shared, team-wide `Comment` entity.
 */
export function CommentThread({ reportId }: { reportId: string }) {
  const { commentsOf, postComment, removeComment } = useAppState();
  const { user } = useAuth();
  const comments = commentsOf(reportId);

  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canPost = draft.trim().length > 0 && !busy;

  async function submit() {
    if (!canPost) return;
    setBusy(true);
    setError(null);
    try {
      await postComment(reportId, draft);
      setDraft('');
    } catch {
      setError('Could not post your comment. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setError(null);
    try {
      await removeComment(reportId, id);
    } catch {
      setError('Could not delete that comment. Please try again.');
    }
  }

  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <p className="text-sm font-medium text-gray-700">Discussion</p>
        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">
          {comments.length}
        </span>
      </div>

      <div className="space-y-3">
        {comments.length === 0 && (
          <p className="rounded-lg border border-dashed border-gray-200 px-3 py-4 text-center text-xs text-gray-400">
            No comments yet. Start the discussion — flag context, reuse
            decisions, or why this report should stay.
          </p>
        )}

        {comments.map((c) => (
          <CommentRow
            key={c.id}
            comment={c}
            canDelete={!!user && user.email === c.authorEmail}
            onDelete={() => remove(c.id)}
          />
        ))}
      </div>

      <div className="mt-3">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') submit();
          }}
          rows={3}
          placeholder="Add a comment…  (⌘/Ctrl + Enter to post)"
          className="w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        <div className="mt-2 flex items-center justify-between">
          {error ? (
            <span className="text-xs text-rose-600">{error}</span>
          ) : (
            <span className="text-xs text-gray-400">
              Visible to everyone on the team.
            </span>
          )}
          <Button variant="primary" size="sm" onClick={submit} disabled={!canPost}>
            {busy ? 'Posting…' : 'Comment'}
          </Button>
        </div>
      </div>
    </div>
  );
}

function CommentRow({
  comment,
  canDelete,
  onDelete,
}: {
  comment: Comment;
  canDelete: boolean;
  onDelete: () => void;
}) {
  const initials = useMemo(
    () =>
      comment.authorName
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? '')
        .join(''),
    [comment.authorName]
  );

  return (
    <div className="flex gap-2.5">
      <div className="mt-0.5 flex h-7 w-7 flex-none items-center justify-center rounded-full bg-blue-100 text-[11px] font-semibold text-blue-700">
        {initials || '?'}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium text-gray-900">
            {comment.authorName}
          </span>
          <span className="text-[11px] text-gray-400">
            {formatWhen(comment.createdAt)}
          </span>
          {canDelete && (
            <button
              onClick={onDelete}
              className="ml-auto text-[11px] text-gray-400 hover:text-rose-600"
            >
              Delete
            </button>
          )}
        </div>
        <p className="whitespace-pre-wrap break-words text-sm text-gray-700">
          {comment.body}
        </p>
      </div>
    </div>
  );
}

function formatWhen(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diffMs = Date.now() - then;
  const min = Math.round(diffMs / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.round(hr / 24);
  if (day < 30) return `${day}d ago`;
  return new Date(iso).toLocaleDateString();
}
