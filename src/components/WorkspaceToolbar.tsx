import { Bell, BellRing, Moon, RefreshCw, Search, Sun, X } from 'lucide-react';
import { UI_COPY, formatEditionBannerDate, formatStoryDate } from '../i18n/translations.ts';
import type { AppLanguage, NewsCategory, ThemeMode } from '../types/news.ts';

interface WorkspaceToolbarProps {
  lang: AppLanguage;
  onChangeLang: (lang: AppLanguage) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  pushEnabled: boolean;
  pushNeedsPermission?: boolean;
  onTogglePush: () => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedCategory: NewsCategory;
  onSelectCategory: (cat: NewsCategory) => void;
  preferredCategories: Exclude<NewsCategory, 'all'>[];
  onTogglePreferredCategory: (cat: Exclude<NewsCategory, 'all'>) => void;
  showPersonalizationRow: boolean;
  providerLabel: string;
  onRefreshFeed: () => void;
  isRefreshing: boolean;
  lastUpdatedAt: string;
}

const CATEGORIES: NewsCategory[] = [
  'all',
  'economy',
  'technology',
  'climate',
  'sports',
  'policy',
  'culture',
];

export function WorkspaceToolbar({
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  pushEnabled,
  pushNeedsPermission = false,
  onTogglePush,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  preferredCategories,
  onTogglePreferredCategory,
  showPersonalizationRow,
  providerLabel,
  onRefreshFeed,
  isRefreshing,
  lastUpdatedAt,
}: WorkspaceToolbarProps) {
  const t = UI_COPY[lang];
  const dateLabel = formatEditionBannerDate(lang);
  const alertsActiveVisual = pushEnabled && !pushNeedsPermission;

  return (
    <section className="border-b border-stone-200 dark:border-stone-800 bg-[#F7F4EE] dark:bg-[#13171A]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 space-y-3">
        {/* Edition metadata + global preferences strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-stone-600 dark:text-stone-300">
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span className="font-medium text-[#1C1917] dark:text-[#F2EFE9]">
              {dateLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span>{t.editionLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{providerLabel}</span>
            {lastUpdatedAt ? (
              <>
                <span aria-hidden="true">·</span>
                <time>{formatStoryDate(lastUpdatedAt, lang)}</time>
              </>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Manual Live Refresh */}
            <button
              type="button"
              onClick={onRefreshFeed}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#1A1F23] text-stone-700 dark:text-stone-200 hover:border-stone-400 dark:hover:border-stone-500 disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{lang === 'bn' ? 'সর্বশেষ আপডেট' : 'Refresh'}</span>
            </button>

            {/* Bilingual language switch: Bangla primary + English */}
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#1A1F23] p-0.5"
            >
              <button
                type="button"
                onClick={() => onChangeLang('bn')}
                className={`px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  lang === 'bn'
                    ? 'bg-[#1C1917] dark:bg-[#F2EFE9] text-white dark:text-[#1C1917]'
                    : 'text-stone-600 dark:text-stone-300 hover:text-[#1C1917] dark:hover:text-white'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  lang === 'en'
                    ? 'bg-[#1C1917] dark:bg-[#F2EFE9] text-white dark:text-[#1C1917]'
                    : 'text-stone-600 dark:text-stone-300 hover:text-[#1C1917] dark:hover:text-white'
                }`}
              >
                English
              </button>
            </div>

            {/* Breaking alerts push toggle */}
            <button
              type="button"
              onClick={onTogglePush}
              title={t.alertsPrompt}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
                alertsActiveVisual
                  ? 'border-[#9A3412] dark:border-[#E07A5F] bg-[#9A3412]/10 dark:bg-[#E07A5F]/15 text-[#9A3412] dark:text-[#FDBA74]'
                  : 'border-stone-300 dark:border-stone-700 bg-white dark:bg-[#1A1F23] text-stone-700 dark:text-stone-300 hover:border-stone-400 dark:hover:border-stone-500'
              }`}
            >
              {alertsActiveVisual ? (
                <BellRing className="w-3.5 h-3.5" />
              ) : (
                <Bell className="w-3.5 h-3.5" />
              )}
              <span>
                {alertsActiveVisual
                  ? t.alertsOn
                  : pushNeedsPermission
                    ? lang === 'bn'
                      ? 'নোটিফিকেশন চালু করুন'
                      : 'Enable alerts'
                    : t.alertsOff}
              </span>
            </button>

            {/* Dark / Light theme switch */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t.lightMode : t.darkMode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#1A1F23] text-stone-700 dark:text-stone-200 hover:border-stone-400 dark:hover:border-stone-500 whitespace-nowrap shrink-0 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
              <span>{theme === 'dark' ? t.lightMode : t.darkMode}</span>
            </button>
          </div>
        </div>

        {/* Category filter tabs + Search input */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1 border-t border-stone-200/80 dark:border-stone-800">
          <div className="flex items-center gap-1 overflow-x-auto py-0.5">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onSelectCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#1C1917] dark:bg-[#F2EFE9] text-white dark:text-[#1C1917]'
                      : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800'
                  }`}
                >
                  {t.categories[cat]}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-9 pr-8 py-1.5 text-sm bg-white dark:bg-[#1A1F23] border border-stone-300 dark:border-stone-700 text-[#1C1917] dark:text-[#F2EFE9] placeholder:text-stone-400 focus:outline-none focus:border-[#9A3412] dark:focus:border-[#E07A5F]"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Personalized Feed Topic Picker (shown when "For You" tab is active) */}
        {showPersonalizationRow ? (
          <div className="pt-3 border-t border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#1C1917] dark:text-[#F2EFE9]">
                {t.personalizeTitle}
              </h2>
              <p className="text-xs text-stone-600 dark:text-stone-400">
                {t.personalizeSubtitle}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(
                ['economy', 'technology', 'climate', 'sports', 'policy', 'culture'] as const
              ).map((cat) => {
                const picked = preferredCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onTogglePreferredCategory(cat)}
                    className={`px-3 py-1.5 text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
                      picked
                        ? 'border-[#9A3412] dark:border-[#E07A5F] bg-[#9A3412] dark:bg-[#C2410C] text-white'
                        : 'border-stone-300 dark:border-stone-700 bg-white dark:bg-[#1A1F23] text-stone-700 dark:text-stone-300 hover:border-stone-500'
                    }`}
                  >
                    {t.categories[cat]}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
