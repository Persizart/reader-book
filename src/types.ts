export interface Chapter {
  title: string;
  content: string;
  wordCount?: number;
}

export interface BookComment {
  id: string;
  bookId: string;
  chapterIndex?: number;
  userId: string;
  userName: string;
  userTitle?: string;
  userPlan?: string;
  userPhoto?: string;
  content: string;
  createdAt: string;
}

export type SubscriptionPlanType = 'silver' | 'bronze' | 'diamond' | 'ruby' | null;

export function getEffectiveBadge(profile: UserProfile | null | undefined): SubscriptionPlanType {
  if (!profile) return null;
  if (profile.subscriptionExpiresAt && new Date(profile.subscriptionExpiresAt).getTime() < Date.now()) {
    return null;
  }
  if (!profile.subscriptionPlan) return null;
  
  const months = profile.premiumActiveMonths;
  if (months !== undefined && months !== null && months > 0) {
    if (months >= 9) return 'ruby';
    if (months >= 6) return 'diamond';
    if (months >= 3) return 'silver';
    if (months >= 1) return 'bronze';
  }
  
  return profile.subscriptionPlan;
}

export interface UserProfile {
  id: string;
  email?: string;
  displayName?: string;
  photoURL?: string;
  subscriptionPlan: SubscriptionPlanType;
  subscriptionExpiresAt: string | null;
  availableBoostsCount: number;
  customBadge: SubscriptionPlanType;
  purchasedBookIds: string[];
  earnings: number;
  walletBalance: number;
  themePreference?: string;
  completedBookIds?: string[];
  customTitle?: string;
  premiumActiveMonths?: number;
  dismissedNotificationIds?: string[];
  bio?: string;
  favoriteGenre?: string;
  subscriptionCancelAtPeriodEnd?: boolean;
  subscriptionId?: string;
}

export interface Book {
  id: string;
  title: string;
  genre: string;
  description: string;
  cover: string | null;
  chapters: Chapter[];
  createdAt: string;
  updatedAt: string;
  creatorId?: string;
  creatorName?: string;
  isPublic?: boolean;
  isFeatured?: boolean;
  featuredUntil?: string;
  likesCount?: number;
  viewsCount?: number;

  isForSale?: boolean;
  salePrice?: number;
  salesCount?: number;

  boostedUntil?: string;
  pdfUrl?: string;
}

export interface ReaderSettings {
  fontSize: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  readingTheme: 'paper' | 'light' | 'dark' | 'sepia';
  fontFamily: 'serif' | 'sans' | 'mono';
}

export interface UserInteraction {
  id: string;
  userId: string;
  bookId: string;
  type: 'like' | 'favorite' | 'save';
  createdAt: string;
}

export const FEATURES_CONFIG = {
  enablePlanSales: false,
  enableAdsTab: false,
  enableHighlights: false,
};


