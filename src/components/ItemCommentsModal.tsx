import { FormEvent, useEffect, useState } from 'react';
import {
  CornerDownLeft,
  Heart,
  MessageCircle,
  Send,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { ItemComment, MenuItem } from '../types/menu';
import { formatRelativeArabicDate } from '../utils/analytics';
import { MAX_AUTHOR_NAME_LENGTH, MAX_COMMENT_LENGTH } from '../utils/security';
import { AskimHeartIcon } from './AskimHeartIcon';

interface ItemCommentsModalProps {
  item: MenuItem | null;
  comments: ItemComment[];
  likesCount: number;
  likedByMe: boolean;
  isOwnerMode: boolean;
  onClose: () => void;
  onToggleLike: (itemId: number) => void;
  onAddComment: (itemId: number, authorName: string, text: string) => void;
  onToggleCommentHeart: (itemId: number, commentId: string) => void;
  onToggleCommentOwnerHeart: (itemId: number, commentId: string) => void;
  onAddReply: (
    itemId: number,
    commentId: string,
    authorName: string,
    text: string,
    asOwner: boolean
  ) => void;
  onToggleReplyHeart: (itemId: number, commentId: string, replyId: string) => void;
  onToggleReplyOwnerHeart: (itemId: number, commentId: string, replyId: string) => void;
  onDeleteComment: (itemId: number, commentId: string) => void;
  onDeleteReply: (itemId: number, commentId: string, replyId: string) => void;
}

export function ItemCommentsModal({
  item,
  comments,
  likesCount,
  likedByMe,
  isOwnerMode,
  onClose,
  onToggleLike,
  onAddComment,
  onToggleCommentHeart,
  onToggleCommentOwnerHeart,
  onAddReply,
  onToggleReplyHeart,
  onToggleReplyOwnerHeart,
  onDeleteComment,
  onDeleteReply,
}: ItemCommentsModalProps) {
  const [authorName, setAuthorName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyAuthor, setReplyAuthor] = useState('');
  const [replyText, setReplyText] = useState('');
  const [replyAsOwner, setReplyAsOwner] = useState(isOwnerMode);
  const [lastSubmitAt, setLastSubmitAt] = useState(0);

  useEffect(() => {
    setReplyAsOwner(isOwnerMode);
  }, [isOwnerMode]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [item, onClose]);

  if (!item) return null;

  function handleSubmitComment(e: FormEvent) {
    e.preventDefault();
    if (!item || !commentText.trim()) return;
    const now = Date.now();
    if (now - lastSubmitAt < 1500) return;
    setLastSubmitAt(now);
    onAddComment(item.id, authorName, commentText);
    setCommentText('');
  }

  function handleSubmitReply(e: FormEvent, commentId: string) {
    e.preventDefault();
    if (!item || !replyText.trim()) return;
    const now = Date.now();
    if (now - lastSubmitAt < 1500) return;
    setLastSubmitAt(now);
    const asOwner = isOwnerMode && replyAsOwner;
    onAddReply(item.id, commentId, asOwner ? 'أشكيم فود' : replyAuthor, replyText, asOwner);
    setReplyText('');
    setReplyingToId(null);
  }

  const totalCount = comments.reduce((sum, c) => sum + 1 + c.replies.length, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-comments-title"
      data-testid="item-comments-modal"
      onClick={onClose}
    >
      <div
        className="filter-panel-enter flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#f7e300]/45 bg-[#141414] text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4 bg-[#101010]">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <MessageCircle className="h-5 w-5 text-[#f7e300] shrink-0" aria-hidden="true" />
              <h2 id="item-comments-title" className="text-base sm:text-lg font-black text-white truncate">
                تعليقات: {item.ar}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-400">
              <span dir="ltr" className="font-latin uppercase tracking-wide">
                {item.fr}
              </span>
              <span className="font-bold text-[#f7e300] tabular-nums">{item.price} دج</span>
              <span className="tabular-nums">{totalCount} تعليق ورد</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleLike(item.id)}
              aria-pressed={likedByMe}
              aria-label={`إعجاب بنجمة بوجبة ${item.ar}`}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-black transition-colors cursor-pointer ${
                likedByMe
                  ? 'border-[#f7e300] bg-[#f7e300] text-[#0a0a0a]'
                  : 'border-white/15 bg-[#1a1a1a] text-neutral-200 hover:border-[#f7e300] hover:text-[#f7e300]'
              }`}
            >
              <Star
                className="h-3.5 w-3.5"
                fill={likedByMe ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
              <span className="tabular-nums">{likesCount}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق التعليقات"
              data-testid="comments-modal-close"
              className="rounded-lg p-2 text-neutral-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {isOwnerMode && (
          <div className="flex items-center gap-2 border-b border-[#f7e300]/25 bg-[#f7e300]/10 px-5 py-2 text-xs font-bold text-[#f7e300]">
            <AskimHeartIcon className="h-4 w-4 shrink-0" active />
            <span>وضع صاحب المطعم مفعّل: يمكنك وضع قلب أشكيم المميز، الرد باسم المطعم، أو الحذف.</span>
          </div>
        )}

        {/* New comment form */}
        <form onSubmit={handleSubmitComment} className="border-b border-white/10 p-4 space-y-2.5 bg-[#161616]">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              maxLength={MAX_AUTHOR_NAME_LENGTH}
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="اسمك (اختياري)"
              aria-label="اسم صاحب التعليق"
              className="rounded-lg border border-white/15 bg-[#1e1e1e] px-3 py-2 text-xs sm:text-sm text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
            />
            <div className="sm:col-span-2 flex gap-2">
              <input
                type="text"
                maxLength={MAX_COMMENT_LENGTH}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="اكتب رأيك أو سؤالك عن هذه الوجبة..."
                aria-label="نص التعليق"
                className="min-w-0 flex-1 rounded-lg border border-white/15 bg-[#1e1e1e] px-3 py-2 text-xs sm:text-sm text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!commentText.trim()}
                data-testid="submit-comment-btn"
                className="inline-flex items-center gap-1 rounded-lg bg-[#f7e300] px-3.5 py-2 text-xs font-black text-[#0a0a0a] hover:bg-[#ffed29] disabled:opacity-45 cursor-pointer shrink-0"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>نشر</span>
              </button>
            </div>
          </div>
        </form>

        {/* Scrollable comments & replies */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {comments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-[#101010] p-8 text-center space-y-1.5">
              <MessageCircle className="h-7 w-7 text-[#f7e300]/70 mx-auto" aria-hidden="true" />
              <p className="text-sm font-bold text-white">لا توجد تعليقات على هذه الوجبة بعد</p>
              <p className="text-xs text-neutral-400">كن أول من يشاركنا رأيه حول {item.ar}!</p>
            </div>
          ) : (
            comments.map((comment) => {
              const isReplying = replyingToId === comment.id;
              return (
                <article
                  key={comment.id}
                  data-testid="comment-card"
                  className={`relative rounded-xl border p-3.5 space-y-2.5 transition-colors ${
                    comment.ownerHearted
                      ? 'border-[#f7e300]/65 bg-[#1b190d]'
                      : 'border-white/10 bg-[#1a1a1a]'
                  }`}
                >
                  {/* Signature top badge: Askim Food Logo Heart from restaurant owner */}
                  {comment.ownerHearted && (
                    <div
                      data-testid="owner-logo-heart-badge"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#f7e300]/60 bg-[#0a0a0a] px-2.5 py-1 text-[11px] font-black text-[#f7e300] shadow-md"
                    >
                      <AskimHeartIcon className="h-4 w-4" active />
                      <span>أعجب مطعم أشكيم فود بهذا التعليق</span>
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-black text-white truncate">
                        {comment.authorName}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {formatRelativeArabicDate(comment.createdAt)}
                      </p>
                    </div>

                    {isOwnerMode && (
                      <button
                        type="button"
                        onClick={() => onDeleteComment(item.id, comment.id)}
                        aria-label={`حذف تعليق ${comment.authorName}`}
                        className="rounded-md p-1.5 text-neutral-500 hover:bg-red-950/60 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <p className="text-sm text-neutral-100 leading-relaxed whitespace-pre-wrap break-words">
                    {comment.text}
                  </p>

                  {/* Reaction actions bar */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {/* Customer Heart */}
                    <button
                      type="button"
                      onClick={() => onToggleCommentHeart(item.id, comment.id)}
                      aria-pressed={comment.heartedByMe}
                      aria-label={`قلب إعجاب لتعليق ${comment.authorName}`}
                      data-testid="comment-heart-btn"
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                        comment.heartedByMe
                          ? 'border-rose-500/70 bg-rose-500/20 text-rose-300'
                          : 'border-white/10 bg-[#121212] text-neutral-300 hover:border-rose-400/50 hover:text-rose-300'
                      }`}
                    >
                      <Heart
                        className="h-3.5 w-3.5"
                        fill={comment.heartedByMe ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                      <span className="tabular-nums">{comment.hearts}</span>
                    </button>

                    {/* Owner's special Askim Logo Heart toggle */}
                    {isOwnerMode && (
                      <button
                        type="button"
                        onClick={() => onToggleCommentOwnerHeart(item.id, comment.id)}
                        aria-pressed={comment.ownerHearted}
                        data-testid="owner-heart-toggle-btn"
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-black transition-colors cursor-pointer ${
                          comment.ownerHearted
                            ? 'border-[#f7e300] bg-[#f7e300] text-[#0a0a0a]'
                            : 'border-[#f7e300]/40 bg-[#f7e300]/10 text-[#f7e300] hover:bg-[#f7e300]/20'
                        }`}
                      >
                        <AskimHeartIcon
                          className="h-4 w-4"
                          active={!comment.ownerHearted}
                        />
                        <span>{comment.ownerHearted ? 'إزالة قلب المطعم' : 'قلب أشكيم المميز'}</span>
                      </button>
                    )}

                    {/* Reply trigger */}
                    <button
                      type="button"
                      onClick={() => {
                        setReplyingToId(isReplying ? null : comment.id);
                        setReplyText('');
                      }}
                      data-testid="comment-reply-trigger"
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121212] px-2.5 py-1 text-xs font-bold text-neutral-300 hover:border-[#f7e300]/50 hover:text-[#f7e300] cursor-pointer"
                    >
                      <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>رد ({comment.replies.length})</span>
                    </button>
                  </div>

                  {/* Replies thread */}
                  {comment.replies.length > 0 && (
                    <div className="mt-2 space-y-2 border-r-2 border-[#f7e300]/35 pr-3">
                      {comment.replies.map((reply) => (
                        <div
                          key={reply.id}
                          data-testid="reply-card"
                          className={`rounded-lg border p-2.5 space-y-1.5 ${
                            reply.isOwner
                              ? 'border-[#f7e300]/55 bg-[#201c0b]'
                              : reply.ownerHearted
                                ? 'border-[#f7e300]/45 bg-[#19170e]'
                                : 'border-white/10 bg-[#121212]'
                          }`}
                        >
                          {reply.ownerHearted && (
                            <div className="inline-flex items-center gap-1 rounded-full border border-[#f7e300]/50 bg-[#0a0a0a] px-2 py-0.5 text-[10px] font-black text-[#f7e300]">
                              <AskimHeartIcon className="h-3.5 w-3.5" active />
                              <span>قلب أشكيم فود</span>
                            </div>
                          )}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              {reply.isOwner && (
                                <AskimHeartIcon className="h-4 w-4 shrink-0" active />
                              )}
                              <span
                                className={`text-xs font-black ${
                                  reply.isOwner ? 'text-[#f7e300]' : 'text-white'
                                }`}
                              >
                                {reply.authorName}
                              </span>
                              {reply.isOwner && (
                                <span className="rounded bg-[#f7e300] px-1.5 py-0.5 text-[10px] font-black text-[#0a0a0a]">
                                  رد المطعم
                                </span>
                              )}
                              <span className="text-[10px] text-neutral-500">
                                {formatRelativeArabicDate(reply.createdAt)}
                              </span>
                            </div>
                            {isOwnerMode && (
                              <button
                                type="button"
                                onClick={() => onDeleteReply(item.id, comment.id, reply.id)}
                                aria-label={`حذف رد ${reply.authorName}`}
                                className="rounded p-1 text-neutral-500 hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed break-words">
                            {reply.text}
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onToggleReplyHeart(item.id, comment.id, reply.id)}
                              aria-pressed={reply.heartedByMe}
                              aria-label={`قلب إعجاب لرد ${reply.authorName}`}
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                                reply.heartedByMe
                                  ? 'border-rose-500/70 bg-rose-500/20 text-rose-300'
                                  : 'border-white/10 bg-[#1a1a1a] text-neutral-400 hover:text-rose-300'
                              }`}
                            >
                              <Heart
                                className="h-3 w-3"
                                fill={reply.heartedByMe ? 'currentColor' : 'none'}
                                aria-hidden="true"
                              />
                              <span className="tabular-nums">{reply.hearts}</span>
                            </button>
                            {isOwnerMode && (
                              <button
                                type="button"
                                onClick={() => onToggleReplyOwnerHeart(item.id, comment.id, reply.id)}
                                aria-pressed={reply.ownerHearted}
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                                  reply.ownerHearted
                                    ? 'border-[#f7e300] bg-[#f7e300] text-[#0a0a0a]'
                                    : 'border-[#f7e300]/35 text-[#f7e300] hover:bg-[#f7e300]/15'
                                }`}
                              >
                                <AskimHeartIcon className="h-3.5 w-3.5" active={!reply.ownerHearted} />
                                <span>{reply.ownerHearted ? 'إزالة القلب' : 'قلب المطعم'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Inline reply composer */}
                  {isReplying && (
                    <form
                      onSubmit={(e) => handleSubmitReply(e, comment.id)}
                      className="mt-2 rounded-lg border border-[#f7e300]/35 bg-[#101010] p-2.5 space-y-2"
                    >
                      {isOwnerMode ? (
                        <label className="flex items-center gap-2 text-xs font-bold text-[#f7e300] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={replyAsOwner}
                            onChange={(e) => setReplyAsOwner(e.target.checked)}
                            className="accent-[#f7e300]"
                          />
                          <span>الرد باسم مطعم أشكيم فود</span>
                        </label>
                      ) : null}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {(!isOwnerMode || !replyAsOwner) && (
                          <input
                            type="text"
                            maxLength={MAX_AUTHOR_NAME_LENGTH}
                            value={replyAuthor}
                            onChange={(e) => setReplyAuthor(e.target.value)}
                            placeholder="اسمك (اختياري)"
                            aria-label="اسم صاحب الرد"
                            className="rounded-md border border-white/15 bg-[#1c1c1c] px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                          />
                        )}
                        <div
                          className={`flex gap-2 ${
                            isOwnerMode && replyAsOwner ? 'sm:col-span-3' : 'sm:col-span-2'
                          }`}
                        >
                          <input
                            type="text"
                            maxLength={MAX_COMMENT_LENGTH}
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder={
                              isOwnerMode && replyAsOwner
                                ? 'اكتب رد المطعم على الزبون...'
                                : 'اكتب ردك على التعليق...'
                            }
                            aria-label="نص الرد"
                            autoFocus
                            className="min-w-0 flex-1 rounded-md border border-white/15 bg-[#1c1c1c] px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={!replyText.trim()}
                            data-testid="submit-reply-btn"
                            className="rounded-md bg-[#f7e300] px-3 py-1.5 text-xs font-black text-[#0a0a0a] disabled:opacity-45 cursor-pointer shrink-0"
                          >
                            إرسال
                          </button>
                        </div>
                      </div>
                    </form>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
