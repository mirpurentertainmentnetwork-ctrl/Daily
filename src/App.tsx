import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ArrowRight, Bookmark, BookmarkCheck, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlbumAdSeparator,
  AtOptionsBanner,
  NativeAdBlock,
  ResponsiveContentAd,
  ResponsiveLeaderboardAd,
  SponsoredDirectLink,
} from './components/AdSlot.tsx';
import { ArticleModal } from './components/ArticleModal.tsx';
import { BreakingToast } from './components/BreakingToast.tsx';
import { NewsImage } from './components/NewsImage.tsx';
import { TopBar, type NavTab } from './components/TopBar.tsx';
import { WorkspaceToolbar } from './components/WorkspaceToolbar.tsx';
import { UI_COPY, formatStoryDate } from './i18n/translations.ts';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase.ts';
import type {
  AppLanguage,
  NewsArticle,
  NewsCategory,
  NewsFeedResponse,
  SavedBookmark,
  ThemeMode,
} from './types/news.ts';

const LOCAL_PREFS_KEY = 'ds_prefs_v1';
const LOCAL_BOOKMARKS_KEY = 'ds_bookmarks_v1';

interface StoredLocalPrefs {
  language: AppLanguage;
  theme: ThemeMode;
  preferredCategories: Exclude<NewsCategory, 'all'>[];
  pushEnabled: boolean;
}

function readLocalPrefs(): StoredLocalPrefs {
  try {
    const raw = localStorage.getItem(LOCAL_PREFS_KEY);
    if (!raw) {
      return {
        language: 'bn',
        theme: 'light',
        preferredCategories: ['economy', 'technology'],
        pushEnabled: true,
      };
    }
    const parsed = JSON.parse(raw) as Partial<StoredLocalPrefs>;
    return {
      language: parsed.language === 'en' ? 'en' : 'bn',
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      preferredCategories: Array.isArray(parsed.preferredCategories)
        ? (parsed.preferredCategories.slice(0, 8) as Exclude<NewsCategory, 'all'>[])
        : ['economy', 'technology'],
      pushEnabled: typeof parsed.pushEnabled === 'boolean' ? parsed.pushEnabled : true,
    };
  } catch {
    return {
      language: 'bn',
      theme: 'light',
      preferredCategories: ['economy', 'technology'],
      pushEnabled: true,
    };
  }
}

function readLocalBookmarks(): SavedBookmark[] {
  try {
    const raw = localStorage.getItem(LOCAL_BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedBookmark[]) : [];
  } catch {
    return [];
  }
}

function bookmarkToArticle(bm: SavedBookmark): NewsArticle {
  return {
    id: bm.articleId,
    titleBn: bm.titleBn,
    titleEn: bm.titleEn,
    summaryBn: bm.summaryBn,
    summaryEn: bm.summaryEn,
    contentBn: bm.summaryBn,
    contentEn: bm.summaryEn,
    category: (['economy', 'technology', 'climate', 'sports', 'policy', 'culture'].includes(
      bm.category,
    )
      ? bm.category
      : 'policy') as NewsArticle['category'],
    scope: bm.scope,
    source: bm.source,
    author: bm.source,
    publishedAt: bm.publishedAt,
    readMinutes: 3,
    imageUrl: bm.imageUrl,
    articleUrl: bm.articleUrl,
    isBreaking: false,
  };
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

type BrowserNotifPermission = NotificationPermission | 'unsupported';

function getBrowserNotificationPermission(): BrowserNotifPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

function isIosSafariNonStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent.toLowerCase();
  const isIos = /iphone|ipad|ipod/.test(ua);
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isIos && !standalone;
}

async function ensureServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    await navigator.serviceWorker.register('/sw.js');
    const readyPromise = navigator.serviceWorker.ready;
    const timeoutPromise = new Promise<null>((resolve) => {
      window.setTimeout(() => resolve(null), 2500);
    });
    const ready = await Promise.race([readyPromise, timeoutPromise]);
    if (ready) return ready;
    return (await navigator.serviceWorker.getRegistration('/')) ?? null;
  } catch {
    return null;
  }
}

export default function App() {
  const initialPrefs = useMemo(() => readLocalPrefs(), []);

  const [lang, setLang] = useState<AppLanguage>(initialPrefs.language);
  const [theme, setTheme] = useState<ThemeMode>(initialPrefs.theme);
  const [preferredCategories, setPreferredCategories] = useState<
    Exclude<NewsCategory, 'all'>[]
  >(initialPrefs.preferredCategories);
  const [pushEnabled, setPushEnabled] = useState<boolean>(initialPrefs.pushEnabled);

  const [activeTab, setActiveTab] = useState<NavTab>('all');
  const [selectedCategory, setSelectedCategory] = useState<NewsCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [provider, setProvider] = useState<NewsFeedResponse['provider']>('none');
  const [feedErrorReason, setFeedErrorReason] = useState<'missing_key' | 'upstream_error' | null>(
    null,
  );
  const [feedErrorMessage, setFeedErrorMessage] = useState<string>('');
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string>('');
  const [feedError, setFeedError] = useState(false);

  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>(() => readLocalBookmarks());
  const [activeArticle, setActiveArticle] = useState<NewsArticle | null>(null);
  const [breakingToast, setBreakingToast] = useState<NewsArticle | null>(null);
  const [notifPermission, setNotifPermission] = useState<BrowserNotifPermission>(() =>
    getBrowserNotificationPermission(),
  );
  const [pushNotice, setPushNotice] = useState<string | null>(null);
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  const t = UI_COPY[lang];

  // Sync Tailwind .dark class and HTML lang attribute
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.lang = lang;
    localStorage.setItem(
      LOCAL_PREFS_KEY,
      JSON.stringify({ language: lang, theme, preferredCategories, pushEnabled }),
    );
  }, [lang, theme, preferredCategories, pushEnabled]);

  const persistUserPrefs = useCallback(
    async (next: Partial<StoredLocalPrefs>, currentUser: User | null) => {
      if (!currentUser) return;
      const userRef = doc(db, 'users', currentUser.uid);
      const payload = {
        uid: currentUser.uid,
        displayName: (currentUser.displayName || 'Reader').slice(0, 80),
        language: next.language ?? lang,
        theme: next.theme ?? theme,
        preferredScope:
          activeTab === 'local' ? 'local' : activeTab === 'worldwide' ? 'worldwide' : 'all',
        preferredCategories: (next.preferredCategories ?? preferredCategories).slice(0, 8),
        pushEnabled: next.pushEnabled ?? pushEnabled,
        updatedAt: serverTimestamp(),
      };
      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          await updateDoc(userRef, {
            displayName: payload.displayName,
            language: payload.language,
            theme: payload.theme,
            preferredScope: payload.preferredScope,
            preferredCategories: payload.preferredCategories,
            pushEnabled: payload.pushEnabled,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(userRef, payload);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${currentUser.uid}`);
      }
    },
    [activeTab, lang, preferredCategories, pushEnabled, theme],
  );

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        const userRef = doc(db, 'users', nextUser.uid);
        try {
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            const data = snap.data();
            if (data.language === 'bn' || data.language === 'en') setLang(data.language);
            if (data.theme === 'light' || data.theme === 'dark') setTheme(data.theme);
            if (Array.isArray(data.preferredCategories)) {
              setPreferredCategories(data.preferredCategories.slice(0, 8));
            }
            if (typeof data.pushEnabled === 'boolean') setPushEnabled(data.pushEnabled);
          } else {
            await setDoc(userRef, {
              uid: nextUser.uid,
              displayName: (nextUser.displayName || 'Reader').slice(0, 80),
              language: lang,
              theme,
              preferredScope: 'all',
              preferredCategories: preferredCategories.slice(0, 8),
              pushEnabled,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `users/${nextUser.uid}`);
        }
      } else {
        setBookmarks(readLocalBookmarks());
      }
    });

    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Firestore real-time bookmarks listener when signed in
  useEffect(() => {
    if (!authReady || !user) return;
    const path = `users/${user.uid}/bookmarks`;
    const q = query(
      collection(db, 'users', user.uid, 'bookmarks'),
      where('ownerId', '==', user.uid),
      limit(50),
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const next: SavedBookmark[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            articleId: String(data.articleId || d.id),
            ownerId: String(data.ownerId || user.uid),
            titleBn: String(data.titleBn || ''),
            titleEn: String(data.titleEn || ''),
            summaryBn: String(data.summaryBn || ''),
            summaryEn: String(data.summaryEn || ''),
            category: String(data.category || 'policy'),
            scope: data.scope === 'local' ? 'local' : 'worldwide',
            source: String(data.source || 'Daily Socializor'),
            imageUrl: String(data.imageUrl || ''),
            articleUrl: String(data.articleUrl || ''),
            publishedAt: String(data.publishedAt || ''),
            savedAt:
              typeof data.savedAt?.toMillis === 'function' ? data.savedAt.toMillis() : Date.now(),
          };
        });
        next.sort((a, b) => b.savedAt - a.savedAt);
        setBookmarks(next);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );
    return unsubscribe;
  }, [authReady, user]);

  // Real breaking news alert dispatcher (Service Worker first for Android/iOS mobile support)
  const triggerBreakingNotification = useCallback(
    async (story: NewsArticle) => {
      if (notifiedIdsRef.current.has(story.id)) return;
      notifiedIdsRef.current.add(story.id);
      setBreakingToast(story);

      if (
        typeof window === 'undefined' ||
        !('Notification' in window) ||
        Notification.permission !== 'granted'
      ) {
        return;
      }

      const title = `Daily Socializor — ${UI_COPY[lang].breakingLabel}`;
      const body = lang === 'bn' ? story.titleBn : story.titleEn;
      const options = {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: `breaking-${story.id}`,
        renotify: true,
        data: { url: '/' },
      } as NotificationOptions;

      try {
        const reg = await ensureServiceWorkerRegistration();
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(title, options);
          return;
        }
      } catch {
        // Fallback to window.Notification on desktop browsers without SW
      }

      try {
        new Notification(title, options);
      } catch {
        // Mobile browsers disallow direct window.Notification; in-app BreakingToast remains active
      }
    },
    [lang],
  );

  // Fetch live news feed from /api/news with no-store cache busting
  const fetchFeed = useCallback(
    async (opts?: { silent?: boolean; forceRefresh?: boolean }) => {
      if (activeTab === 'saved') return;
      if (opts?.silent) {
        setIsRefreshing(true);
      } else {
        setLoadingFeed(true);
      }
      setFeedError(false);

      const apiScope =
        activeTab === 'local' ? 'local' : activeTab === 'worldwide' ? 'worldwide' : 'all';

      const params = new URLSearchParams({
        scope: apiScope,
        category: selectedCategory,
        lang,
        q: searchQuery.trim(),
      });
      if (opts?.forceRefresh) {
        params.set('refresh', '1');
      }

      try {
        const res = await fetch(`/api/news?${params.toString()}`, {
          cache: 'no-store',
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as NewsFeedResponse;
        setArticles(data.articles);
        setProvider(data.provider);
        setFeedErrorReason(data.errorReason ?? null);
        setFeedErrorMessage(data.errorMessage ?? '');
        setLastUpdatedAt(data.fetchedAt || new Date().toISOString());

        if (pushEnabled && data.articles.length > 0) {
          const newest = data.articles[0];
          if (newest && !notifiedIdsRef.current.has(newest.id)) {
            triggerBreakingNotification(newest);
          }
        }
      } catch {
        if (!opts?.silent) {
          setFeedError(true);
        }
      } finally {
        setLoadingFeed(false);
        setIsRefreshing(false);
      }
    },
    [activeTab, lang, pushEnabled, searchQuery, selectedCategory, triggerBreakingNotification],
  );

  useEffect(() => {
    void fetchFeed();
  }, [fetchFeed]);

  // Automatic 45s live feed & breaking news check
  useEffect(() => {
    if (activeTab === 'saved') return;
    const timer = window.setInterval(() => {
      void fetchFeed({ silent: true, forceRefresh: true });
    }, 45000);
    return () => window.clearInterval(timer);
  }, [activeTab, fetchFeed]);

  useEffect(() => {
    if (!pushEnabled) return;
    let cancelled = false;

    async function checkBreaking() {
      try {
        const res = await fetch(`/api/breaking?lang=${lang}`, { cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { stories: NewsArticle[] };
        const firstUnseen = data.stories.find((s) => !notifiedIdsRef.current.has(s.id));
        if (firstUnseen && !cancelled) {
          triggerBreakingNotification(firstUnseen);
        }
      } catch {
        // Ignore transient check failure
      }
    }

    const timer = window.setInterval(() => {
      void checkBreaking();
    }, 30000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [lang, pushEnabled, triggerBreakingNotification]);

  async function handleTogglePush() {
    setPushNotice(null);
    const currentPerm = getBrowserNotificationPermission();
    setNotifPermission(currentPerm);

    // If alerts are enabled in local prefs but browser permission was never requested yet (common on mobile),
    // ask permission immediately on tap rather than turning alerts off.
    if (pushEnabled && currentPerm === 'default' && 'Notification' in window) {
      try {
        const result = await Notification.requestPermission();
        setNotifPermission(result);
        if (result === 'granted') {
          await ensureServiceWorkerRegistration();
          if (articles[0]) {
            notifiedIdsRef.current.delete(articles[0].id);
            void triggerBreakingNotification(articles[0]);
          }
        } else if (result === 'denied') {
          setPushNotice(
            lang === 'bn'
              ? 'ফোন বা ব্রাউজারে নোটিফিকেশন ব্লক করা আছে। ব্রাউজার সেটিংস থেকে এই সাইটের জন্য Notifications Allow করুন।'
              : 'Notifications are blocked in your browser. Please allow notifications for this site in browser settings.',
          );
        }
      } catch {
        // Safe fallback to in-app breaking alerts
      }
      return;
    }

    const next = !pushEnabled;
    if (next) {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        if (Notification.permission === 'default') {
          try {
            const result = await Notification.requestPermission();
            setNotifPermission(result);
            if (result === 'denied') {
              setPushNotice(
                lang === 'bn'
                  ? 'ফোন বা ব্রাউজারে নোটিফিকেশন ব্লক করা আছে। ব্রাউজার সেটিংস থেকে Notifications Allow করুন।'
                  : 'Notifications are blocked in your browser. Please allow notifications in site settings.',
              );
            }
          } catch {
            // Safe fallback
          }
        } else if (Notification.permission === 'denied') {
          setPushNotice(
            lang === 'bn'
              ? 'ব্রাউজার সেটিংস থেকে Notifications Allow করুন, তা না হলে শুধু সাইটের ভেতরে ব্রেকিং অ্যালার্ট দেখা যাবে।'
              : 'Notifications are blocked in site settings. Allow them there to receive mobile push alerts.',
          );
        }
        await ensureServiceWorkerRegistration();
      } else if (isIosSafariNonStandalone()) {
        setPushNotice(
          lang === 'bn'
            ? 'আইফোনে পুশ নোটিফিকেশন পেতে Safari-তে Share → Add to Home Screen দিয়ে অ্যাপটি হোম স্ক্রিন থেকে ওপেন করুন।'
            : 'On iPhone/iPad, tap Share → Add to Home Screen in Safari and open Daily Socializor from your Home Screen for push alerts.',
        );
      }
    }

    setPushEnabled(next);
    if (next && articles[0]) {
      notifiedIdsRef.current.delete(articles[0].id);
      void triggerBreakingNotification(articles[0]);
    }
    void persistUserPrefs({ pushEnabled: next }, user);
  }

  function handleChangeLang(nextLang: AppLanguage) {
    setLang(nextLang);
    void persistUserPrefs({ language: nextLang }, user);
  }

  function handleToggleTheme() {
    const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    void persistUserPrefs({ theme: nextTheme }, user);
  }

  function handleTogglePreferredCategory(cat: Exclude<NewsCategory, 'all'>) {
    const exists = preferredCategories.includes(cat);
    const next = exists
      ? preferredCategories.filter((c) => c !== cat)
      : [...preferredCategories, cat].slice(0, 8);
    setPreferredCategories(next);
    void persistUserPrefs({ preferredCategories: next }, user);
  }

  const savedIds = useMemo(() => new Set(bookmarks.map((b) => b.articleId)), [bookmarks]);

  async function handleToggleSave(article: NewsArticle) {
    const isAlreadySaved = savedIds.has(article.id);

    if (!user) {
      const next = isAlreadySaved
        ? bookmarks.filter((b) => b.articleId !== article.id)
        : [
            {
              articleId: article.id,
              ownerId: 'local',
              titleBn: article.titleBn,
              titleEn: article.titleEn,
              summaryBn: article.summaryBn,
              summaryEn: article.summaryEn,
              category: article.category,
              scope: article.scope,
              source: article.source,
              imageUrl: article.imageUrl,
              articleUrl: article.articleUrl,
              publishedAt: article.publishedAt,
              savedAt: Date.now(),
            },
            ...bookmarks,
          ];
      setBookmarks(next);
      localStorage.setItem(LOCAL_BOOKMARKS_KEY, JSON.stringify(next));
      return;
    }

    const safeDocId = article.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
    const bmRef = doc(db, 'users', user.uid, 'bookmarks', safeDocId);

    try {
      if (isAlreadySaved) {
        await deleteDoc(bmRef);
      } else {
        await setDoc(bmRef, {
          articleId: safeDocId,
          ownerId: user.uid,
          titleBn: (article.titleBn || article.titleEn).slice(0, 280),
          titleEn: (article.titleEn || article.titleBn).slice(0, 280),
          summaryBn: (article.summaryBn || '').slice(0, 600),
          summaryEn: (article.summaryEn || '').slice(0, 600),
          category: article.category.slice(0, 40),
          scope: article.scope,
          source: (article.source || 'Daily Socializor').slice(0, 100),
          imageUrl: (article.imageUrl || '').slice(0, 500),
          articleUrl: (article.articleUrl || '').slice(0, 500),
          publishedAt: (article.publishedAt || new Date().toISOString()).slice(0, 60),
          savedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(
        error,
        isAlreadySaved ? OperationType.DELETE : OperationType.CREATE,
        `users/${user.uid}/bookmarks/${safeDocId}`,
      );
    }
  }

  async function handleSignIn() {
    try {
      await signInWithGoogle();
    } catch {
      // Popup closed by user
    }
  }

  async function handleSignOut() {
    try {
      await signOutUser();
    } catch {
      // Ignore sign-out error
    }
  }

  const visibleArticles = useMemo(() => {
    if (activeTab === 'saved') {
      const savedAsArticles = bookmarks.map(bookmarkToArticle);
      return savedAsArticles.filter((a) => {
        if (selectedCategory !== 'all' && a.category !== selectedCategory) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          return `${a.titleBn} ${a.titleEn} ${a.summaryBn} ${a.summaryEn}`
            .toLowerCase()
            .includes(q);
        }
        return true;
      });
    }

    if (activeTab === 'foryou' && preferredCategories.length > 0) {
      const prioritized = articles.filter((a) => preferredCategories.includes(a.category));
      const rest = articles.filter((a) => !preferredCategories.includes(a.category));
      return [...prioritized, ...rest];
    }

    return articles;
  }, [activeTab, articles, bookmarks, preferredCategories, searchQuery, selectedCategory]);

  const leadArticle = visibleArticles[0] ?? null;
  const featureArticles = useMemo(
    () => visibleArticles.slice(1).filter((a) => Boolean(a.imageUrl)).slice(0, 9),
    [visibleArticles],
  );
  const featureAlbums = useMemo(() => chunkArray(featureArticles, 3), [featureArticles]);
  const briefArticles = useMemo(() => {
    const featureIds = new Set(featureArticles.map((a) => a.id));
    return visibleArticles.slice(1).filter((a) => !featureIds.has(a.id));
  }, [featureArticles, visibleArticles]);
  const briefAlbums = useMemo(() => chunkArray(briefArticles, 4), [briefArticles]);

  const providerLabel = provider === 'none' ? t.curatedDeskNotice : t.liveDeskNotice;
  const adLabel = lang === 'bn' ? 'বিজ্ঞাপন' : 'Advertisement';

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] dark:bg-[#0E1113] text-[#1C1917] dark:text-[#F2EFE9] transition-colors duration-150">
      <TopBar
        lang={lang}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        user={user}
        authReady={authReady}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
      />

      <WorkspaceToolbar
        lang={lang}
        onChangeLang={handleChangeLang}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        pushEnabled={pushEnabled}
        pushNeedsPermission={
          notifPermission === 'default' ||
          (notifPermission === 'unsupported' && isIosSafariNonStandalone())
        }
        onTogglePush={() => void handleTogglePush()}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        preferredCategories={preferredCategories}
        onTogglePreferredCategory={handleTogglePreferredCategory}
        showPersonalizationRow={activeTab === 'foryou'}
        providerLabel={providerLabel}
        onRefreshFeed={() => void fetchFeed({ silent: true, forceRefresh: true })}
        isRefreshing={isRefreshing}
        lastUpdatedAt={lastUpdatedAt}
      />

      {pushNotice ? (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="flex items-start justify-between gap-3 border border-[#9A3412]/30 dark:border-[#E07A5F]/40 bg-[#9A3412]/10 dark:bg-[#E07A5F]/10 px-4 py-3 text-xs sm:text-sm text-[#1C1917] dark:text-[#F2EFE9]">
            <p className="leading-relaxed">{pushNotice}</p>
            <button
              type="button"
              onClick={() => setPushNotice(null)}
              aria-label={t.close}
              className="p-1 text-stone-600 dark:text-stone-300 hover:text-[#1C1917] dark:hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Top Leaderboard Ad Slot: 728x90 Desktop + 320x50 Mobile */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
        <ResponsiveLeaderboardAd label={adLabel} />
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-10">
        {loadingFeed && activeTab !== 'saved' ? (
          <div className="space-y-8">
            <div className="py-16 text-center space-y-3">
              <p className="font-editorial-serif text-lg text-stone-600 dark:text-stone-300">
                {t.loadingNews}
              </p>
            </div>
            <NativeAdBlock lang={lang} />
          </div>
        ) : feedError && activeTab !== 'saved' ? (
          <div className="space-y-8">
            <div className="py-16 text-center space-y-4">
              <p className="font-editorial-serif text-xl font-bold">{t.feedEmptyTitle}</p>
              <button
                type="button"
                onClick={() => void fetchFeed({ forceRefresh: true })}
                className="px-4 py-2 text-xs font-medium bg-[#1C1917] dark:bg-[#F2EFE9] text-white dark:text-[#1C1917]"
              >
                {t.retry}
              </button>
            </div>
            <NativeAdBlock lang={lang} />
            <AlbumAdSeparator lang={lang} variant={2} />
          </div>
        ) : visibleArticles.length === 0 ? (
          <div className="space-y-8">
            <div className="py-16 max-w-lg mx-auto text-center space-y-4 border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#15191C] p-10">
              <h1 className="font-editorial-serif text-2xl font-bold">
                {activeTab === 'saved' ? t.savedEmptyTitle : t.feedEmptyTitle}
              </h1>
              <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                {activeTab === 'saved'
                  ? t.savedEmptyBody
                  : feedErrorReason === 'missing_key'
                    ? lang === 'bn'
                      ? 'লাইভ সংবাদ দেখানোর জন্য অনুগ্রহ করে Settings → Secrets প্যানেলে FREE_NEWS_API কী সেট করুন।'
                      : 'Please configure your FREE_NEWS_API key in Settings → Secrets to load live stories.'
                    : feedErrorMessage || t.feedEmptyBody}
              </p>
              {activeTab !== 'saved' ? (
                <button
                  type="button"
                  onClick={() => void fetchFeed({ forceRefresh: true })}
                  className="px-4 py-2 text-xs font-medium bg-[#1C1917] dark:bg-[#F2EFE9] text-white dark:text-[#1C1917]"
                >
                  {t.retry}
                </button>
              ) : null}
            </div>
            <NativeAdBlock lang={lang} />
            <AlbumAdSeparator lang={lang} variant={2} />
          </div>
        ) : (
          <>
            {/* Tier 1: Lead Story */}
            {leadArticle ? (
              <section
                aria-label="Lead story"
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pb-10 border-b border-stone-200 dark:border-stone-800"
              >
                <div
                  className={`${
                    leadArticle.imageUrl ? 'lg:col-span-5' : 'lg:col-span-12 max-w-4xl'
                  } flex flex-col justify-between space-y-6`}
                >
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600 dark:text-stone-400 tabular-nums">
                      {leadArticle.isBreaking ? (
                        <>
                          <span className="font-bold tracking-wider uppercase text-[#9A3412] dark:text-[#FDBA74]">
                            {t.breakingLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      ) : null}
                      <span>
                        {leadArticle.scope === 'local' ? t.localLabel : t.worldwideLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{t.categories[leadArticle.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {leadArticle.readMinutes} {t.minRead}
                      </span>
                    </div>

                    <h1
                      onClick={() => setActiveArticle(leadArticle)}
                      className="font-editorial-serif text-3xl sm:text-4xl lg:text-[2.6rem] font-bold leading-[1.18] text-balance cursor-pointer hover:text-[#9A3412] dark:hover:text-[#FDBA74] transition-colors"
                    >
                      {lang === 'bn' ? leadArticle.titleBn : leadArticle.titleEn}
                    </h1>

                    {(() => {
                      const title = lang === 'bn' ? leadArticle.titleBn : leadArticle.titleEn;
                      const summary = lang === 'bn' ? leadArticle.summaryBn : leadArticle.summaryEn;
                      return summary && summary.trim() !== title.trim() ? (
                        <p className="text-base text-stone-700 dark:text-stone-300 leading-relaxed line-clamp-3">
                          {summary}
                        </p>
                      ) : null;
                    })()}
                  </div>

                  <div className="space-y-4 pt-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                      <span className="font-medium text-stone-700 dark:text-stone-300">
                        {leadArticle.author}
                      </span>
                      <span aria-hidden="true">·</span>
                      <time>{formatStoryDate(leadArticle.publishedAt, lang)}</time>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setActiveArticle(leadArticle)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#1C1917] dark:bg-[#F2EFE9] text-white dark:text-[#1C1917] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                      >
                        <span>{t.readStory}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleToggleSave(leadArticle)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
                          savedIds.has(leadArticle.id)
                            ? 'border-[#9A3412] dark:border-[#E07A5F] text-[#9A3412] dark:text-[#FDBA74]'
                            : 'border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-stone-500'
                        }`}
                      >
                        {savedIds.has(leadArticle.id) ? (
                          <BookmarkCheck className="w-3.5 h-3.5" />
                        ) : (
                          <Bookmark className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {savedIds.has(leadArticle.id) ? t.savedStory : t.saveStory}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {leadArticle.imageUrl ? (
                  <div
                    onClick={() => setActiveArticle(leadArticle)}
                    className="lg:col-span-7 cursor-pointer overflow-hidden bg-stone-100 dark:bg-[#15191C] border border-stone-200 dark:border-stone-800"
                  >
                    <NewsImage
                      src={leadArticle.imageUrl}
                      alt={lang === 'bn' ? leadArticle.titleBn : leadArticle.titleEn}
                      title={lang === 'bn' ? leadArticle.titleBn : leadArticle.titleEn}
                      className="w-full h-64 sm:h-80 lg:h-full object-cover hover:scale-[1.01] transition-transform duration-300"
                    />
                  </div>
                ) : null}
              </section>
            ) : null}

            {/* Post-Lead Ad Section: Responsive Banner + Native Ad Container */}
            <div className="space-y-6">
              <ResponsiveContentAd label={adLabel} />
              <NativeAdBlock lang={lang} />
            </div>

            {/* Tier 2: Photo Features in mini 3-card albums, each followed by an ad break */}
            {featureAlbums.length > 0 ? (
              <section aria-label="Featured dispatches" className="space-y-8">
                {featureAlbums.map((album, albumIdx) => (
                  <div key={`feature-album-${albumIdx}`} className="space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                      {album.map((article) => {
                        const title = lang === 'bn' ? article.titleBn : article.titleEn;
                        const summary = lang === 'bn' ? article.summaryBn : article.summaryEn;
                        const isSaved = savedIds.has(article.id);

                        return (
                          <article
                            key={article.id}
                            className="flex flex-col justify-between border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#15191C]"
                          >
                            <div>
                              <div
                                onClick={() => setActiveArticle(article)}
                                className="cursor-pointer overflow-hidden aspect-[4/3] bg-stone-100 dark:bg-[#1A1F23] border-b border-stone-200 dark:border-stone-800"
                              >
                                <NewsImage
                                  src={article.imageUrl}
                                  alt={title}
                                  title={title}
                                  className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                                />
                              </div>

                              <div className="p-5 space-y-3">
                                <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                                  {article.isBreaking ? (
                                    <>
                                      <span className="font-semibold text-[#9A3412] dark:text-[#FDBA74]">
                                        {t.breakingLabel}
                                      </span>
                                      <span aria-hidden="true">·</span>
                                    </>
                                  ) : null}
                                  <span>
                                    {article.scope === 'local' ? t.localLabel : t.worldwideLabel}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>{t.categories[article.category]}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {article.readMinutes} {t.minRead}
                                  </span>
                                </div>

                                <h2
                                  onClick={() => setActiveArticle(article)}
                                  className="font-editorial-serif text-xl font-bold leading-snug cursor-pointer hover:text-[#9A3412] dark:hover:text-[#FDBA74] transition-colors"
                                >
                                  {title}
                                </h2>

                                {summary && summary.trim() !== title.trim() ? (
                                  <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-3">
                                    {summary}
                                  </p>
                                ) : null}
                              </div>
                            </div>

                            <div className="px-5 pb-5 pt-3 border-t border-stone-100 dark:border-stone-800/80 flex items-center justify-between gap-3">
                              <button
                                type="button"
                                onClick={() => setActiveArticle(article)}
                                className="text-xs font-semibold text-[#1C1917] dark:text-[#F2EFE9] hover:text-[#9A3412] dark:hover:text-[#FDBA74] whitespace-nowrap"
                              >
                                {t.readStory}
                              </button>

                              <button
                                type="button"
                                onClick={() => void handleToggleSave(article)}
                                className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
                                  isSaved
                                    ? 'text-[#9A3412] dark:text-[#FDBA74]'
                                    : 'text-stone-500 dark:text-stone-400 hover:text-[#1C1917] dark:hover:text-white'
                                }`}
                              >
                                {isSaved ? (
                                  <BookmarkCheck className="w-3.5 h-3.5" />
                                ) : (
                                  <Bookmark className="w-3.5 h-3.5" />
                                )}
                                <span>{isSaved ? t.savedStory : t.saveStory}</span>
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>

                    <AlbumAdSeparator lang={lang} variant={albumIdx} />
                  </div>
                ))}
              </section>
            ) : null}

            {/* Tier 3: Desk Briefs in mini 4-story albums with ad breaks + Editorial Ad Rail */}
            <section
              aria-label="Desk briefs and sponsor rail"
              className="pt-8 border-t border-stone-200 dark:border-stone-800 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
            >
              <div className="lg:col-span-8 space-y-8">
                {briefAlbums.length > 0 ? (
                  briefAlbums.map((album, albumIdx) => (
                    <div key={`brief-album-${albumIdx}`} className="space-y-8">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 divide-y md:divide-y-0 md:gap-y-8">
                        {album.map((article) => {
                          const title = lang === 'bn' ? article.titleBn : article.titleEn;
                          const summary = lang === 'bn' ? article.summaryBn : article.summaryEn;
                          const isSaved = savedIds.has(article.id);

                          return (
                            <article
                              key={article.id}
                              className="py-5 md:py-0 md:pb-6 md:border-b border-stone-200 dark:border-stone-800 flex flex-col justify-between space-y-3"
                            >
                              <div className="space-y-2">
                                <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                                  <span>
                                    {article.scope === 'local' ? t.localLabel : t.worldwideLabel}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>{t.categories[article.category]}</span>
                                  <span aria-hidden="true">·</span>
                                  <time>{formatStoryDate(article.publishedAt, lang)}</time>
                                </div>

                                <h3
                                  onClick={() => setActiveArticle(article)}
                                  className="font-editorial-serif text-lg font-bold leading-snug cursor-pointer hover:text-[#9A3412] dark:hover:text-[#FDBA74] transition-colors"
                                >
                                  {title}
                                </h3>

                                {summary && summary.trim() !== title.trim() ? (
                                  <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-2">
                                    {summary}
                                  </p>
                                ) : null}
                              </div>

                              <div className="flex items-center justify-between pt-1">
                                <span className="text-xs text-stone-500 dark:text-stone-400">
                                  {article.source}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleSave(article)}
                                  className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
                                    isSaved
                                      ? 'text-[#9A3412] dark:text-[#FDBA74]'
                                      : 'text-stone-500 dark:text-stone-400 hover:text-[#1C1917] dark:hover:text-white'
                                  }`}
                                >
                                  {isSaved ? (
                                    <BookmarkCheck className="w-3.5 h-3.5" />
                                  ) : (
                                    <Bookmark className="w-3.5 h-3.5" />
                                  )}
                                  <span>{isSaved ? t.savedStory : t.saveStory}</span>
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>

                      <AlbumAdSeparator
                        lang={lang}
                        variant={albumIdx + 1}
                        includeDirectLink={albumIdx % 2 === 0}
                      />
                    </div>
                  ))
                ) : (
                  <AlbumAdSeparator lang={lang} variant={2} />
                )}
              </div>

              {/* Right Sidebar: 300x250 + Direct Link + 160x300 & 160x600 Skyscrapers */}
              <aside className="lg:col-span-4 space-y-6">
                <AtOptionsBanner
                  adKey="8cc9f7355511c3641e668763bc5fa543"
                  width={300}
                  height={250}
                  scriptSrc="https://bicea.org/22/8cc9f7355511c3641e668763bc5fa543"
                  label={adLabel}
                />

                <SponsoredDirectLink lang={lang} />

                <div className="flex flex-wrap items-start justify-center gap-4">
                  <AtOptionsBanner
                    adKey="ad2ff8e4a6201244e1e3bcc78c7a793c"
                    width={160}
                    height={300}
                    scriptSrc="https://bicea.org/22/ad2ff8e4a6201244e1e3bcc78c7a793c"
                    label={adLabel}
                  />
                  <AtOptionsBanner
                    adKey="334ee9536c69bf46c1fc9c21998dd033"
                    width={160}
                    height={600}
                    scriptSrc="https://bicea.org/22/334ee9536c69bf46c1fc9c21998dd033"
                    label={adLabel}
                  />
                </div>
              </aside>
            </section>

            {/* Bottom Pre-Footer Leaderboard Ad across every page/tab */}
            <AlbumAdSeparator lang={lang} variant={0} />
          </>
        )}
      </main>

      <footer className="border-t border-stone-200 dark:border-stone-800 bg-[#F7F4EE] dark:bg-[#13171A] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-stone-600 dark:text-stone-400">
          <div className="space-y-1">
            <p className="font-editorial-serif text-sm font-bold text-[#1C1917] dark:text-[#F2EFE9]">
              Daily Socializor
            </p>
            <p>{t.editionLabel}</p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('local')}
              className="hover:text-[#1C1917] dark:hover:text-white transition-colors"
            >
              {t.navLocal}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('worldwide')}
              className="hover:text-[#1C1917] dark:hover:text-white transition-colors"
            >
              {t.navWorldwide}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('saved')}
              className="hover:text-[#1C1917] dark:hover:text-white transition-colors"
            >
              {t.navSaved}
            </button>
          </div>
        </div>
      </footer>

      <ArticleModal
        article={activeArticle}
        lang={lang}
        isSaved={activeArticle ? savedIds.has(activeArticle.id) : false}
        onToggleSave={(art) => void handleToggleSave(art)}
        onClose={() => setActiveArticle(null)}
        user={user}
        onSignIn={() => void handleSignIn()}
      />

      <BreakingToast
        story={breakingToast}
        lang={lang}
        onOpen={(story) => {
          setActiveArticle(story);
          setBreakingToast(null);
        }}
        onDismiss={() => setBreakingToast(null)}
      />
    </div>
  );
}
