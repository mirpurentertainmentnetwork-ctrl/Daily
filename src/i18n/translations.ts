import type { AppLanguage, FeedScope, NewsCategory } from '../types/news.ts';

export const UI_COPY: Record<
  AppLanguage,
  {
    brand: string;
    editionLabel: string;
    navAll: string;
    navLocal: string;
    navWorldwide: string;
    navForYou: string;
    navSaved: string;
    signIn: string;
    signOut: string;
    searchPlaceholder: string;
    darkMode: string;
    lightMode: string;
    alertsOn: string;
    alertsOff: string;
    alertsPrompt: string;
    breakingLabel: string;
    readStory: string;
    saveStory: string;
    savedStory: string;
    minRead: string;
    localLabel: string;
    worldwideLabel: string;
    personalizeTitle: string;
    personalizeSubtitle: string;
    allTopics: string;
    close: string;
    commentsTitle: string;
    commentsEmpty: string;
    commentPlaceholder: string;
    commentPost: string;
    commentEdit: string;
    commentSave: string;
    commentCancel: string;
    commentDelete: string;
    commentEditedTag: string;
    signInToComment: string;
    signInToSave: string;
    savedEmptyTitle: string;
    savedEmptyBody: string;
    feedEmptyTitle: string;
    feedEmptyBody: string;
    sourceExternalLink: string;
    liveDeskNotice: string;
    curatedDeskNotice: string;
    loadingNews: string;
    retry: string;
    categories: Record<NewsCategory, string>;
    scopes: Record<FeedScope, string>;
  }
> = {
  bn: {
    brand: 'Daily Socializor',
    editionLabel: 'ঢাকা ও আন্তর্জাতিক সংস্করণ',
    navAll: 'মূল পাতা',
    navLocal: 'বাংলাদেশ',
    navWorldwide: 'বিশ্ব',
    navForYou: 'আপনার জন্য',
    navSaved: 'সংরক্ষিত',
    signIn: 'সাইন ইন',
    signOut: 'সাইন আউট',
    searchPlaceholder: 'শিরোনাম বা বিষয় খুঁজুন...',
    darkMode: 'ডার্ক মোড',
    lightMode: 'লাইট মোড',
    alertsOn: 'ব্রেকিং অ্যালার্ট চালু',
    alertsOff: 'ব্রেকিং অ্যালার্ট',
    alertsPrompt: 'ব্রেকিং সংবাদ তাৎক্ষণিক নোটিফিকেশন হিসেবে পান',
    breakingLabel: 'সর্বশেষ সংবাদ',
    readStory: 'সম্পূর্ণ পড়ুন',
    saveStory: 'সংরক্ষণ করুন',
    savedStory: 'সংরক্ষিত',
    minRead: 'মিনিট পাঠ',
    localLabel: 'স্থানীয়',
    worldwideLabel: 'আন্তর্জাতিক',
    personalizeTitle: 'আপনার পছন্দের বিষয় বেছে নিন',
    personalizeSubtitle: 'নির্বাচিত বিষয় অনুযায়ী আপনার ব্যক্তিগত নিউজ ফিড সাজানো হবে।',
    allTopics: 'সব বিষয়',
    close: 'বন্ধ করুন',
    commentsTitle: 'পাঠকের মতামত',
    commentsEmpty: 'এখনো কোনো মন্তব্য নেই। প্রথম মতামতটি আপনি দিন।',
    commentPlaceholder: 'এই সংবাদ সম্পর্কে আপনার মতামত লিখুন...',
    commentPost: 'মন্তব্য প্রকাশ করুন',
    commentEdit: 'সম্পাদনা',
    commentSave: 'সংরক্ষণ',
    commentCancel: 'বাতিল',
    commentDelete: 'মুছুন',
    commentEditedTag: 'সম্পাদিত',
    signInToComment: 'মন্তব্য করতে এবং সংরক্ষণ সিঙ্ক করতে গুগল দিয়ে সাইন ইন করুন।',
    signInToSave: 'অ্যাকাউন্টে সংরক্ষণ করতে সাইন ইন করুন',
    savedEmptyTitle: 'কোনো সংরক্ষিত সংবাদ নেই',
    savedEmptyBody: 'পরে পড়ার জন্য যেকোনো সংবাদের পাশে "সংরক্ষণ করুন" বোতামে ক্লিক করুন।',
    feedEmptyTitle: 'কোনো সংবাদ পাওয়া যায়নি',
    feedEmptyBody: 'অনুসন্ধান শব্দ বা বিষয় পরিবর্তন করে আবার চেষ্টা করুন।',
    sourceExternalLink: 'মূল প্রতিবেদন দেখুন',
    liveDeskNotice: 'লাইভ নিউজ: FreeNewsAPI',
    curatedDeskNotice: 'লাইভ এপিআই সংযোগ প্রয়োজন',
    loadingNews: 'লাইভ সংবাদ লোড হচ্ছে...',
    retry: 'আবার চেষ্টা করুন',
    categories: {
      all: 'সব',
      economy: 'অর্থনীতি',
      technology: 'প্রযুক্তি',
      climate: 'জলবায়ু',
      sports: 'খেলাধুলা',
      policy: 'নীতি ও সমাজ',
      culture: 'সংস্কৃতি',
    },
    scopes: {
      all: 'সকল সংবাদ',
      local: 'স্থানীয় (বাংলাদেশ)',
      worldwide: 'বিশ্বজুড়ে',
    },
  },
  en: {
    brand: 'Daily Socializor',
    editionLabel: 'Dhaka & Global Edition',
    navAll: 'Top Stories',
    navLocal: 'Local',
    navWorldwide: 'Worldwide',
    navForYou: 'For You',
    navSaved: 'Saved',
    signIn: 'Sign in',
    signOut: 'Sign out',
    searchPlaceholder: 'Search headlines or topics...',
    darkMode: 'Dark mode',
    lightMode: 'Light mode',
    alertsOn: 'Breaking alerts on',
    alertsOff: 'Breaking alerts',
    alertsPrompt: 'Receive push alerts for breaking stories',
    breakingLabel: 'Breaking',
    readStory: 'Read full story',
    saveStory: 'Save for later',
    savedStory: 'Saved',
    minRead: 'min read',
    localLabel: 'Local',
    worldwideLabel: 'Worldwide',
    personalizeTitle: 'Tailor Your Feed',
    personalizeSubtitle: 'Selected topics prioritize matching stories across your personalized stream.',
    allTopics: 'All topics',
    close: 'Close',
    commentsTitle: 'Reader Discussion',
    commentsEmpty: 'No comments yet. Start the conversation below.',
    commentPlaceholder: 'Share a thoughtful perspective on this story...',
    commentPost: 'Post comment',
    commentEdit: 'Edit',
    commentSave: 'Save',
    commentCancel: 'Cancel',
    commentDelete: 'Delete',
    commentEditedTag: 'Edited',
    signInToComment: 'Sign in with Google to post comments and sync saved stories across devices.',
    signInToSave: 'Sign in to sync saved stories',
    savedEmptyTitle: 'Your reading list is empty',
    savedEmptyBody: 'Select "Save for later" on any story to build your personal archive.',
    feedEmptyTitle: 'No live stories available',
    feedEmptyBody: 'Try adjusting your search query, switching scope, or reloading the live feed.',
    sourceExternalLink: 'Read original dispatch',
    liveDeskNotice: 'Live Feed: FreeNewsAPI',
    curatedDeskNotice: 'Live API key required',
    loadingNews: 'Loading live dispatches...',
    retry: 'Try again',
    categories: {
      all: 'All',
      economy: 'Economy',
      technology: 'Technology',
      climate: 'Climate',
      sports: 'Sports',
      policy: 'Policy & Civic',
      culture: 'Culture',
    },
    scopes: {
      all: 'All Editions',
      local: 'Local (Bangladesh)',
      worldwide: 'Worldwide',
    },
  },
};

export function formatStoryDate(iso: string, lang: AppLanguage): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatEditionBannerDate(lang: AppLanguage): string {
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date());
}
