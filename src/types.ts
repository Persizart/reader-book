export interface Chapter {
  title: string;
  content: string;
  wordCount?: number;
}

export interface BookComment {
  id: string;
  bookId: string;
  chapterIndex?: number; // Check if the comment belongs to a chapter instead of the general book page
  userId: string;
  userName: string;
  userTitle?: string;
  userPlan?: string;
  userPhoto?: string; // Author dynamic profile image/avatar URL
  content: string;
  createdAt: string;
}

export type SubscriptionPlanType = 'silver' | 'bronze' | 'diamond' | 'ruby' | null;

export function getEffectiveBadge(profile: UserProfile | null | undefined): SubscriptionPlanType {
  if (!profile) return null;
  // If subscription has expired, they get no badge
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
  
  // Backward compatibility with legacy plans if months not explicitly set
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
  earnings: number; // Balance from book sales
  walletBalance: number; // For buying books inside the platform
  themePreference?: string; // Custom customization setting
  completedBookIds?: string[]; // Book IDs finished by the reader
  customTitle?: string; // Currently equipped title/role of achievements
  premiumActiveMonths?: number; // Cumulative active Premium subscription months
  dismissedNotificationIds?: string[]; // Persistent notification dismissals
  bio?: string; // Biography/About me section
  favoriteGenre?: string; // Preferred literature genre
  subscriptionCancelAtPeriodEnd?: boolean; // True if subscription autorenew is turned off but user still has days left
  subscriptionId?: string; // Active Mercado Pago preapproval subscription ID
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

  // Book selling features
  isForSale?: boolean;
  salePrice?: number;
  salesCount?: number;

  // Premium Boost feature
  boostedUntil?: string; // ISO String for boost expiry (each boost lasts 1 day)
  pdfUrl?: string; // Optional URL for PDF document
}

export interface ReaderSettings {
  fontSize: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  readingTheme: 'paper' | 'light' | 'dark' | 'sepia';
  fontFamily: 'serif' | 'sans' | 'mono';
}

export interface UserInteraction {
  id: string; // Composite: `userId_bookId_type`
  userId: string;
  bookId: string;
  type: 'like' | 'favorite' | 'save';
  createdAt: string;
}

export const FEATURES_CONFIG = {
  enablePlanSales: false,
  enableAdsTab: false, // Quando for true, reabilita a aba de Anúncios e todo fluxo correspondente
  enableHighlights: false, // Quando for true, reabilita a área visual de Destaques Gerais
};


