export type AppLanguage = 'bn' | 'en';
export type ThemeMode = 'light' | 'dark';
export type FeedScope = 'all' | 'local' | 'worldwide';
export type NewsCategory =
  | 'all'
  | 'economy'
  | 'technology'
  | 'climate'
  | 'sports'
  | 'policy'
  | 'culture';

export interface NewsArticle {
  id: string;
  uuid?: string;
  hasDetails?: boolean;
  titleBn: string;
  titleEn: string;
  summaryBn: string;
  summaryEn: string;
  contentBn: string;
  contentEn: string;
  category: Exclude<NewsCategory, 'all'>;
  scope: 'local' | 'worldwide';
  source: string;
  author: string;
  publishedAt: string;
  readMinutes: number;
  imageUrl: string;
  imageCaptionBn?: string;
  imageCaptionEn?: string;
  articleUrl: string;
  isBreaking: boolean;
}

export interface NewsFeedResponse {
  articles: NewsArticle[];
  provider: 'freenewsapi' | 'gnews' | 'newsdata' | 'newsapi' | 'none';
  hasLiveKey: boolean;
  fetchedAt: string;
  errorReason?: 'missing_key' | 'upstream_error';
  errorMessage?: string;
}

export interface ArticleComment {
  id: string;
  articleId: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  body: string;
  language: AppLanguage;
  status: 'published';
  edited: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface UserPreferences {
  uid: string;
  displayName: string;
  language: AppLanguage;
  theme: ThemeMode;
  preferredScope: FeedScope;
  preferredCategories: Exclude<NewsCategory, 'all'>[];
  pushEnabled: boolean;
}

export interface SavedBookmark {
  articleId: string;
  ownerId: string;
  titleBn: string;
  titleEn: string;
  summaryBn: string;
  summaryEn: string;
  category: string;
  scope: 'local' | 'worldwide';
  source: string;
  imageUrl: string;
  articleUrl: string;
  publishedAt: string;
  savedAt: number;
}
