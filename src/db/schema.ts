import { pgTable, text, integer, boolean, doublePrecision, timestamp, json, serial } from 'drizzle-orm/pg-core';

// Users Table
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email'),
  displayName: text('display_name'),
  photoURL: text('photo_url'),
  subscriptionPlan: text('subscription_plan'), // 'silver' | 'bronze' | 'diamond' | 'ruby' | null
  subscriptionExpiresAt: text('subscription_expires_at'),
  availableBoostsCount: integer('available_boosts_count').default(0),
  customBadge: text('custom_badge'),
  purchasedBookIds: json('purchased_book_ids').default([]), // array of book IDs
  earnings: doublePrecision('earnings').default(0.0),
  walletBalance: doublePrecision('wallet_balance').default(0.0),
  themePreference: text('theme_preference').default('dark'),
  completedBookIds: json('completed_book_ids').default([]),
  customTitle: text('custom_title'),
  premiumActiveMonths: integer('premium_active_months').default(0),
  dismissedNotificationIds: json('dismissed_notification_ids').default([]),
  bio: text('bio'),
  favoriteGenre: text('favorite_genre'),
  subscriptionCancelAtPeriodEnd: boolean('subscription_cancel_at_period_end').default(false),
  subscriptionId: text('subscription_id'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Books Table
export const books = pgTable('books', {
  id: text('id').primaryKey(), // Using string unique UUID/nanoid as Firestore did
  title: text('title').notNull(),
  genre: text('genre').notNull(),
  description: text('description').notNull(),
  cover: text('cover'),
  chapters: json('chapters').notNull().default([]), // Chapter[]
  createdAt: text('created_at').notNull(), // ISO Date String
  updatedAt: text('updated_at').notNull(), // ISO Date String
  creatorId: text('creator_id'),
  creatorName: text('creator_name'),
  isPublic: boolean('is_public').default(false),
  isFeatured: boolean('is_featured').default(false),
  featuredUntil: text('featured_until'),
  likesCount: integer('likes_count').default(0),
  viewsCount: integer('views_count').default(0),
  isForSale: boolean('is_for_sale').default(false),
  salePrice: doublePrecision('sale_price').default(0.0),
  salesCount: integer('sales_count').default(0),
  boostedUntil: text('boosted_until'),
  pdfUrl: text('pdf_url'),
});

// Book Comments Table
export const bookComments = pgTable('book_comments', {
  id: text('id').primaryKey(),
  bookId: text('book_id').notNull(),
  chapterIndex: integer('chapter_index'),
  userId: text('user_id').notNull(),
  userName: text('user_name').notNull(),
  userTitle: text('user_title'),
  userPlan: text('user_plan'),
  userPhoto: text('user_photo'),
  content: text('content').notNull(),
  createdAt: text('created_at').notNull(), // ISO Date String
});

// User Interactions Table (Likes, Favorites, Saves)
export const userInteractions = pgTable('user_interactions', {
  id: text('id').primaryKey(), // Composite: `userId_bookId_type`
  userId: text('user_id').notNull(),
  bookId: text('book_id').notNull(),
  type: text('type').notNull(), // 'like' | 'favorite' | 'save'
  createdAt: text('created_at').notNull(), // ISO Date String
});

// Notifications Table
export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  createdAt: text('created_at').notNull(), // ISO Date String
  senderName: text('sender_name'),
  senderId: text('sender_id'),
});

