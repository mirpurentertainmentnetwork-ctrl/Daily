import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { MessageSquare, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { UI_COPY, formatStoryDate } from '../i18n/translations.ts';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import type { AppLanguage, ArticleComment } from '../types/news.ts';

interface CommentsPanelProps {
  articleId: string;
  lang: AppLanguage;
  user: User | null;
  onSignIn: () => void;
}

export function CommentsPanel({ articleId, lang, user, onSignIn }: CommentsPanelProps) {
  const t = UI_COPY[lang];
  const [comments, setComments] = useState<ArticleComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setLoading(true);
    const commentsRef = collection(db, 'comments');
    const q = query(
      commentsRef,
      where('articleId', '==', articleId),
      where('status', '==', 'published'),
      limit(50),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: ArticleComment[] = snapshot.docs.map((snap) => {
          const data = snap.data();
          const createdMillis =
            typeof data.createdAt?.toMillis === 'function' ? data.createdAt.toMillis() : Date.now();
          const updatedMillis =
            typeof data.updatedAt?.toMillis === 'function' ? data.updatedAt.toMillis() : createdMillis;
          return {
            id: snap.id,
            articleId: String(data.articleId || articleId),
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || 'Reader'),
            authorPhoto: String(data.authorPhoto || ''),
            body: String(data.body || ''),
            language: data.language === 'en' ? 'en' : 'bn',
            status: 'published',
            edited: Boolean(data.edited),
            createdAt: createdMillis,
            updatedAt: updatedMillis,
          };
        });
        list.sort((a, b) => b.createdAt - a.createdAt);
        setComments(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'comments');
      },
    );

    return unsubscribe;
  }, [articleId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    const cleanBody = draft.trim();
    if (cleanBody.length < 2 || cleanBody.length > 1000) {
      setFormError(
        lang === 'bn'
          ? 'মন্তব্য ২ থেকে ১০০০ অক্ষরের মধ্যে হতে হবে।'
          : 'Comments must be between 2 and 1,000 characters.',
      );
      return;
    }

    setFormError('');
    setSubmitting(true);
    const commentDoc = doc(collection(db, 'comments'));
    try {
      await setDoc(commentDoc, {
        articleId: articleId.slice(0, 128),
        authorId: user.uid,
        authorName: (user.displayName || 'Daily Socializor Reader').slice(0, 80),
        authorPhoto: (user.photoURL || '').slice(0, 500),
        body: cleanBody,
        language: lang,
        status: 'published',
        edited: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setDraft('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `comments/${commentDoc.id}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveEdit(commentId: string) {
    const cleanBody = editDraft.trim();
    if (cleanBody.length < 2 || cleanBody.length > 1000) return;

    try {
      await updateDoc(doc(db, 'comments', commentId), {
        body: cleanBody,
        edited: true,
        updatedAt: serverTimestamp(),
      });
      setEditingId(null);
      setEditDraft('');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `comments/${commentId}`);
    }
  }

  async function handleDelete(commentId: string) {
    try {
      await deleteDoc(doc(db, 'comments', commentId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `comments/${commentId}`);
    }
  }

  return (
    <section className="pt-8 mt-8 border-t border-stone-200 dark:border-stone-800 space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-editorial-serif text-xl font-bold text-[#1C1917] dark:text-[#F2EFE9] flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-[#9A3412] dark:text-[#E07A5F]" />
          <span>{t.commentsTitle}</span>
          <span className="text-sm font-editorial-sans font-normal text-stone-500 dark:text-stone-400 tabular-nums">
            ({comments.length})
          </span>
        </h3>
      </div>

      {user ? (
        <form onSubmit={handleSubmit} className="space-y-3">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder={t.commentPlaceholder}
            className="w-full p-3 text-sm bg-white dark:bg-[#1A1F23] border border-stone-300 dark:border-stone-700 text-[#1C1917] dark:text-[#F2EFE9] placeholder:text-stone-400 focus:outline-none focus:border-[#9A3412] dark:focus:border-[#E07A5F]"
          />
          {formError ? (
            <p className="text-xs text-red-700 dark:text-red-400">{formError}</p>
          ) : null}
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
              {draft.length}/1000
            </span>
            <button
              type="submit"
              disabled={submitting || draft.trim().length < 2}
              className="px-4 py-2 text-xs font-medium bg-[#1C1917] dark:bg-[#F2EFE9] text-white dark:text-[#1C1917] disabled:opacity-40 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              {t.commentPost}
            </button>
          </div>
        </form>
      ) : (
        <div className="p-4 border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-[#15191C] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-stone-700 dark:text-stone-300">{t.signInToComment}</p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-4 py-2 text-xs font-medium bg-[#9A3412] dark:bg-[#C2410C] text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            {t.signIn}
          </button>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-stone-500 dark:text-stone-400">{t.loadingNews}</p>
      ) : comments.length === 0 ? (
        <p className="text-sm text-stone-500 dark:text-stone-400 py-4">{t.commentsEmpty}</p>
      ) : (
        <ul className="divide-y divide-stone-200 dark:divide-stone-800">
          {comments.map((comment) => {
            const isAuthor = user?.uid === comment.authorId;
            const isEditing = editingId === comment.id;
            return (
              <li key={comment.id} className="py-4 space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400">
                    <span className="font-semibold text-[#1C1917] dark:text-[#F2EFE9]">
                      {comment.authorName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <time className="tabular-nums">
                      {formatStoryDate(new Date(comment.createdAt).toISOString(), lang)}
                    </time>
                    {comment.edited ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{t.commentEditedTag}</span>
                      </>
                    ) : null}
                  </div>

                  {isAuthor && !isEditing ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(comment.id);
                          setEditDraft(comment.body);
                        }}
                        className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-[#1C1917] dark:hover:text-white"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{t.commentEdit}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(comment.id)}
                        className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-red-700 dark:hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t.commentDelete}</span>
                      </button>
                    </div>
                  ) : null}
                </div>

                {isEditing ? (
                  <div className="space-y-2 pt-1">
                    <textarea
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      rows={2}
                      maxLength={1000}
                      className="w-full p-2.5 text-sm bg-white dark:bg-[#1A1F23] border border-stone-300 dark:border-stone-700 text-[#1C1917] dark:text-[#F2EFE9]"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleSaveEdit(comment.id)}
                        className="px-3 py-1.5 text-xs font-medium bg-[#1C1917] dark:bg-[#F2EFE9] text-white dark:text-[#1C1917]"
                      >
                        {t.commentSave}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 text-xs font-medium border border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-300"
                      >
                        {t.commentCancel}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm leading-relaxed text-stone-800 dark:text-stone-200 whitespace-pre-line">
                    {comment.body}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
