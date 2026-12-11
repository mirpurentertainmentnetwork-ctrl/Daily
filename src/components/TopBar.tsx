import type { User } from 'firebase/auth';
import { UI_COPY } from '../i18n/translations.ts';
import type { AppLanguage } from '../types/news.ts';

export type NavTab = 'all' | 'local' | 'worldwide' | 'foryou' | 'saved';

interface TopBarProps {
  lang: AppLanguage;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function TopBar({
  lang,
  activeTab,
  onSelectTab,
  user,
  authReady,
  onSignIn,
  onSignOut,
}: TopBarProps) {
  const t = UI_COPY[lang];

  const navItems: { id: NavTab; label: string }[] = [
    { id: 'all', label: t.navAll },
    { id: 'local', label: t.navLocal },
    { id: 'worldwide', label: t.navWorldwide },
    { id: 'foryou', label: t.navForYou },
    { id: 'saved', label: t.navSaved },
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#FBF9F5]/95 dark:bg-[#0E1113]/95 backdrop-blur-sm border-b border-stone-200 dark:border-stone-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onSelectTab('all')}
          className="font-editorial-serif text-xl sm:text-2xl font-bold tracking-tight text-[#1C1917] dark:text-[#F2EFE9] whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
        >
          {t.brand}
        </button>

        <nav
          aria-label="Primary sections"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  isActive
                    ? 'border-[#9A3412] dark:border-[#E07A5F] text-[#1C1917] dark:text-[#F2EFE9]'
                    : 'border-transparent text-stone-600 dark:text-stone-400 hover:text-[#1C1917] dark:hover:text-[#F2EFE9] hover:border-stone-300 dark:hover:border-stone-700'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          {!authReady ? (
            <span className="inline-block px-4 py-2 text-xs font-medium text-stone-400 whitespace-nowrap shrink-0">
              ...
            </span>
          ) : user ? (
            <button
              type="button"
              onClick={onSignOut}
              title={user.displayName || t.signOut}
              className="px-4 py-2 text-xs font-medium bg-stone-900 dark:bg-[#F2EFE9] text-[#FBF9F5] dark:text-[#1C1917] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <span className="max-w-[140px] inline-block truncate align-bottom">
                {user.displayName?.split(' ')[0] || t.signOut} · {t.signOut}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-medium bg-[#9A3412] dark:bg-[#C2410C] text-white hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              {t.signIn}
            </button>
          )}
        </div>
      </div>

      {/* Mobile secondary single-row scrollable navigation */}
      <nav
        aria-label="Mobile sections"
        className="flex md:hidden items-center gap-5 px-4 py-2 overflow-x-auto border-t border-stone-200 dark:border-stone-800 text-xs font-medium"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                isActive
                  ? 'border-[#9A3412] dark:border-[#E07A5F] text-[#1C1917] dark:text-[#F2EFE9]'
                  : 'border-transparent text-stone-600 dark:text-stone-400'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
