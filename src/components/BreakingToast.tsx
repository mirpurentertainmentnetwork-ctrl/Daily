import { ArrowRight, BellRing, X } from 'lucide-react';
import { UI_COPY } from '../i18n/translations.ts';
import type { AppLanguage, NewsArticle } from '../types/news.ts';

interface BreakingToastProps {
  story: NewsArticle | null;
  lang: AppLanguage;
  onOpen: (story: NewsArticle) => void;
  onDismiss: () => void;
}

export function BreakingToast({ story, lang, onOpen, onDismiss }: BreakingToastProps) {
  if (!story) return null;
  const t = UI_COPY[lang];
  const title = lang === 'bn' ? story.titleBn : story.titleEn;

  return (
    <aside
      aria-live="polite"
      className="fixed bottom-4 right-4 z-40 max-w-sm w-[calc(100vw-2rem)] bg-[#1C1917] dark:bg-[#F2EFE9] text-[#FBF9F5] dark:text-[#1C1917] border border-stone-700 dark:border-stone-300 shadow-xl p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider uppercase text-[#FDBA74] dark:text-[#9A3412]">
            <BellRing className="w-3.5 h-3.5 shrink-0" />
            <span>{t.breakingLabel}</span>
          </p>
          <p className="font-editorial-serif text-sm font-bold leading-snug line-clamp-2">
            {title}
          </p>
          <button
            type="button"
            onClick={() => onOpen(story)}
            className="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4 hover:opacity-80 pt-1"
          >
            <span>{t.readStory}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label={t.close}
          className="p-1 opacity-75 hover:opacity-100 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}
