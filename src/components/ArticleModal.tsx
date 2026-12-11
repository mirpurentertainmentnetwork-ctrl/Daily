import type { User } from 'firebase/auth';
import { Bookmark, BookmarkCheck, ExternalLink, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { UI_COPY, formatStoryDate } from '../i18n/translations.ts';
import type { AppLanguage, NewsArticle } from '../types/news.ts';
import {
  AtOptionsBanner,
  ResponsiveContentAd,
  SponsoredDirectLink,
} from './AdSlot.tsx';
import { ArticleAudioPlayer } from './ArticleAudioPlayer.tsx';
import { CommentsPanel } from './CommentsPanel.tsx';
import { NewsImage } from './NewsImage.tsx';

interface ArticleModalProps {
  article: NewsArticle | null;
  lang: AppLanguage;
  isSaved: boolean;
  onToggleSave: (article: NewsArticle) => void;
  onClose: () => void;
  user: User | null;
  onSignIn: () => void;
}

export function ArticleModal({
  article,
  lang,
  isSaved,
  onToggleSave,
  onClose,
  user,
  onSignIn,
}: ArticleModalProps) {
  const [hydratedArticle, setHydratedArticle] = useState<NewsArticle | null>(article);
  const [loadingDetails, setLoadingDetails] = useState(false);

  useEffect(() => {
    setHydratedArticle(article);
    if (!article || article.hasDetails || !article.uuid) {
      setLoadingDetails(false);
      return;
    }

    let cancelled = false;
    setLoadingDetails(true);
    fetch(`/api/news/details?uuid=${encodeURIComponent(article.uuid)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { detail?: Partial<NewsArticle> } | null) => {
        if (cancelled || !data?.detail) return;
        const detail = data.detail;
        setHydratedArticle((prev) =>
          prev && prev.id === article.id
            ? {
                ...prev,
                ...detail,
                titleBn: detail.titleBn || prev.titleBn,
                titleEn: detail.titleEn || prev.titleEn,
                summaryBn: detail.summaryBn || prev.summaryBn,
                summaryEn: detail.summaryEn || prev.summaryEn,
                contentBn: detail.contentBn || prev.contentBn,
                contentEn: detail.contentEn || prev.contentEn,
                imageUrl: detail.imageUrl || prev.imageUrl,
                articleUrl: detail.articleUrl || prev.articleUrl,
                hasDetails: true,
              }
            : prev,
        );
      })
      .catch(() => {
        // Keep lightweight headline/metadata if detail request fails
      })
      .finally(() => {
        if (!cancelled) setLoadingDetails(false);
      });

    return () => {
      cancelled = true;
    };
  }, [article]);

  useEffect(() => {
    if (!article) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [article, onClose]);

  const current = hydratedArticle;
  if (!current) return null;

  const t = UI_COPY[lang];
  const title = lang === 'bn' ? current.titleBn : current.titleEn;
  const summary = lang === 'bn' ? current.summaryBn : current.summaryEn;
  const content = lang === 'bn' ? current.contentBn : current.contentEn;
  const caption = lang === 'bn' ? current.imageCaptionBn : current.imageCaptionEn;
  const paragraphs = content.split(/\n\n+/).filter(Boolean);
  const scopeText = current.scope === 'local' ? t.localLabel : t.worldwideLabel;
  const adLabel = lang === 'bn' ? 'বিজ্ঞাপন' : 'Advertisement';
  const midAdIndex = Math.min(2, Math.max(0, Math.floor(paragraphs.length / 2) - 1));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex justify-center p-0 sm:p-6 lg:p-10"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <article className="w-full max-w-3xl bg-[#FBF9F5] dark:bg-[#111518] text-[#1C1917] dark:text-[#F2EFE9] border border-stone-200 dark:border-stone-800 shadow-2xl my-auto">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-6 py-4 bg-[#FBF9F5]/95 dark:bg-[#111518]/95 border-b border-stone-200 dark:border-stone-800">
          <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400 truncate">
            <span>{scopeText}</span>
            <span aria-hidden="true">·</span>
            <span>{t.categories[current.category]}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{current.source}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleSave(current)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
                isSaved
                  ? 'border-[#9A3412] dark:border-[#E07A5F] bg-[#9A3412]/10 dark:bg-[#E07A5F]/15 text-[#9A3412] dark:text-[#FDBA74]'
                  : 'border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-stone-500'
              }`}
            >
              {isSaved ? (
                <BookmarkCheck className="w-3.5 h-3.5" />
              ) : (
                <Bookmark className="w-3.5 h-3.5" />
              )}
              <span>{isSaved ? t.savedStory : t.saveStory}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="p-2 text-stone-500 hover:text-[#1C1917] dark:hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-6 sm:px-10 py-8">
          <header className="max-w-2xl mx-auto space-y-4 pb-6 border-b border-stone-200 dark:border-stone-800">
            {current.isBreaking ? (
              <p className="text-xs font-semibold tracking-widest uppercase text-[#9A3412] dark:text-[#FDBA74]">
                {t.breakingLabel}
              </p>
            ) : null}

            <h1 className="font-editorial-serif text-2xl sm:text-4xl font-bold leading-tight text-balance">
              {title}
            </h1>

            {summary && summary !== title ? (
              <p className="text-base sm:text-lg text-stone-700 dark:text-stone-300 leading-relaxed">
                {summary}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400 pt-1 tabular-nums">
              <span className="font-medium text-stone-700 dark:text-stone-300">
                {current.author}
              </span>
              <span aria-hidden="true">·</span>
              <time>{formatStoryDate(current.publishedAt, lang)}</time>
              <span aria-hidden="true">·</span>
              <span>
                {current.readMinutes} {t.minRead}
              </span>
            </div>

            <div className="pt-2">
              <ArticleAudioPlayer title={title} body={content} lang={lang} />
            </div>
          </header>

          {current.imageUrl ? (
            <figure className="my-8 max-w-2xl mx-auto">
              <NewsImage
                src={current.imageUrl}
                alt={title}
                title={title}
                className="w-full aspect-video object-cover bg-stone-100 dark:bg-stone-900"
              />
              {caption ? (
                <figcaption className="text-xs font-editorial-serif italic text-stone-500 dark:text-stone-400 mt-2">
                  {caption}
                </figcaption>
              ) : null}
            </figure>
          ) : null}

          <div className="max-w-2xl mx-auto my-6 py-3 border-y border-stone-200 dark:border-stone-800">
            <ResponsiveContentAd label={adLabel} compactMobile />
          </div>

          <div className="max-w-2xl mx-auto space-y-5 text-[16px] leading-[1.8] text-stone-800 dark:text-stone-200 mt-6">
            {loadingDetails ? (
              <p className="text-sm text-stone-500 dark:text-stone-400">{t.loadingNews}</p>
            ) : null}

            {paragraphs.map((para, idx) => (
              <div key={idx} className="space-y-5">
                <p
                  className={
                    idx === 0
                      ? 'first-letter:text-4xl first-letter:font-editorial-serif first-letter:font-bold first-letter:float-left first-letter:mr-2.5 first-letter:mt-1 first-letter:leading-none'
                      : ''
                  }
                >
                  {para}
                </p>
                {idx === midAdIndex ? (
                  <div className="py-4 my-4 border-y border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row items-center justify-center gap-4">
                    <AtOptionsBanner
                      adKey="8cc9f7355511c3641e668763bc5fa543"
                      width={300}
                      height={250}
                      scriptSrc="https://bicea.org/22/8cc9f7355511c3641e668763bc5fa543"
                      label={adLabel}
                    />
                    <div className="w-full max-w-xs">
                      <SponsoredDirectLink lang={lang} />
                    </div>
                  </div>
                ) : null}
              </div>
            ))}

            {current.articleUrl ? (
              <div className="pt-4">
                <a
                  href={current.articleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#9A3412] dark:text-[#FDBA74] hover:underline"
                >
                  <span>{t.sourceExternalLink}</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            ) : null}

            <div className="py-4 border-t border-stone-200 dark:border-stone-800">
              <ResponsiveContentAd label={adLabel} />
            </div>

            <CommentsPanel
              articleId={current.id}
              lang={lang}
              user={user}
              onSignIn={onSignIn}
            />
          </div>
        </div>
      </article>
    </div>
  );
}
