import { FEATURES_CONFIG } from './src/types';
import express from "express";
import path from "path";
import fs from "fs";
import JSZip from "jszip";
import Stripe from "stripe";
import dotenv from "dotenv";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { GoogleGenAI } from "@google/genai";
import axios from "axios";
import { initializeApp } from 'firebase-admin/app';
import { getStorage, Bucket } from 'firebase-admin/storage';
import fileUpload from 'express-fileupload';
import { db } from "./src/db/index.ts";
import { users, books, bookComments, userInteractions, notifications } from "./src/db/schema.ts";
import { eq, and, desc } from "drizzle-orm";

// Load environment variables in development
dotenv.config();

const ai = process.env.GEMINI_API_KEY ? new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
}) : null;

let stripeClient: Stripe | null = null;
let adminInitialized = false;
let storageBucket: Bucket | null = null;

function initializeAdmin() {
  if (adminInitialized) return;
  try {
    initializeApp();
    adminInitialized = true;
  } catch (e) {
    console.error("Failed to initialize Firebase Admin:", e);
  }
}

function getStorageBucket(): Bucket | null {
  if (!storageBucket) {
    initializeAdmin();
    try {
      storageBucket = getStorage().bucket(process.env.STORAGE_BUCKET || "gen-lang-client-0893580733.firebasestorage.app");
    } catch (e) {
      console.error("Failed to get storage bucket:", e);
    }
  }
  return storageBucket;
}

function getStripe(): Stripe {
  if (!stripeClient) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      throw new Error("A variável de ambiente STRIPE_SECRET_KEY é obrigatória.");
    }
    stripeClient = new Stripe(key);
  }
  return stripeClient;
}

let elevenlabsClient: ElevenLabsClient | null = null;
let lastElevenLabsKey: string | null = null;

function getElevenLabs(): ElevenLabsClient {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) {
    throw new Error("A variável de ambiente ELEVENLABS_API_KEY é obrigatória.");
  }
  if (!elevenlabsClient || lastElevenLabsKey !== key) {
    elevenlabsClient = new ElevenLabsClient({ apiKey: key });
    lastElevenLabsKey = key;
  }
  return elevenlabsClient;
}

function normalizePath(p: string): string {
  const parts = p.replace(/\\/g, '/').split('/');
  const stack: string[] = [];
  for (const part of parts) {
    if (part === '.' || part === '') {
      continue;
    }
    if (part === '..') {
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  return stack.join('/');
}

interface EpubChapter {
  title: string;
  content: string;
  wordCount: number;
}

async function parseEpub(buffer: Buffer): Promise<{ title: string; chapters: EpubChapter[] }> {
  const zip = await JSZip.loadAsync(buffer);
  
  // 1. Read META-INF/container.xml to find .opf file path, case/backslash insensitive
  const containerKey = Object.keys(zip.files).find(
    k => k.toLowerCase().replace(/\\/g, '/') === "meta-inf/container.xml"
  );
  if (!containerKey) {
    throw new Error("Formato EPUB inválido: META-INF/container.xml não encontrado.");
  }
  const containerXml = await zip.file(containerKey)?.async("string");
  if (!containerXml) {
    throw new Error("Formato EPUB inválido: Não foi possível ler META-INF/container.xml.");
  }
  
  const rootfileMatch = containerXml.match(/<rootfile\s+[^>]*full-path=["']([^"']+)["']/i);
  if (!rootfileMatch) {
    throw new Error("Formato EPUB inválido: Caminho do arquivo OPF não encontrado no container.xml.");
  }
  
  const opfPath = rootfileMatch[1];
  const opfPathNormalized = opfPath.replace(/\\/g, '/');
  const opfDir = opfPathNormalized.includes('/') ? opfPathNormalized.substring(0, opfPathNormalized.lastIndexOf('/') + 1) : '';
  
  const opfKey = Object.keys(zip.files).find(
    k => k.toLowerCase().replace(/\\/g, '/') === opfPathNormalized.toLowerCase()
  );
  if (!opfKey) {
    throw new Error(`Arquivo OPF não encontrado em: ${opfPath}`);
  }
  const opfXml = await zip.file(opfKey)?.async("string");
  if (!opfXml) {
    throw new Error(`Não foi possível ler o arquivo OPF em: ${opfPath}`);
  }
  
  // 2. Parse OPF file to get Metadata (Title)
  let title = "Livro EPUB";
  const titleMatch = opfXml.match(/<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i) || opfXml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch) {
    title = titleMatch[1].replace(/<[^>]+>/g, '').trim();
  }
  
  // 3. Parse OPF file for manifest items (highly robust matcher)
  const manifestItems: Record<string, { href: string; mediaType: string }> = {};
  const itemMatches = opfXml.match(/<item\s+[\s\S]*?>/gi) || [];
  for (const tag of itemMatches) {
    const idMatch = tag.match(/id=["']([^"']+)["']/i);
    const hrefMatch = tag.match(/href=["']([^"']+)["']/i);
    const mediaTypeMatch = tag.match(/media-type=["']([^"']+)["']/i);
    if (idMatch && hrefMatch) {
      manifestItems[idMatch[1]] = {
        href: hrefMatch[1],
        mediaType: mediaTypeMatch ? mediaTypeMatch[1] : ''
      };
    }
  }
  
  // 4. Parse OPF file spine to get sequential reading order
  const spinalItemrefs: string[] = [];
  const spineMatches = opfXml.match(/<itemref\s+[\s\S]*?>/gi) || [];
  for (const tag of spineMatches) {
    const idrefMatch = tag.match(/idref=["']([^"']+)["']/i);
    if (idrefMatch) {
      spinalItemrefs.push(idrefMatch[1]);
    }
  }
  
  // 5. Load and extract text/title from each sequential XHTML document
  const chapters: EpubChapter[] = [];
  for (const [index, idref] of spinalItemrefs.entries()) {
    const item = manifestItems[idref];
    if (!item) continue;
    
    // Support files with query parameters or hash anchors
    const cleanHref = decodeURIComponent(item.href.split('#')[0].split('?')[0]);
    
    // Only parse XHTML/HTML content documents
    const isHtml = 
      (item.mediaType && item.mediaType.includes('xhtml')) || 
      (item.mediaType && item.mediaType.includes('html')) || 
      cleanHref.endsWith('.xhtml') || 
      cleanHref.endsWith('.html') ||
      cleanHref.endsWith('.htm') ||
      cleanHref.endsWith('.xml');

    if (isHtml) {
      // Resolve path
      const contentPath = normalizePath(opfDir + cleanHref);
      
      // Find fileEntry using finding function to support case-insensitive and prefix issues
      let fileEntry = zip.file(contentPath) || zip.file(contentPath.replace(/^\//, ''));
      if (!fileEntry) {
        const normalizedTarget = contentPath.toLowerCase().replace(/\\/g, '/');
        const keys = Object.keys(zip.files);
        const simpleFilename = cleanHref.toLowerCase();
        
        const matchKey = keys.find(k => k.toLowerCase().replace(/\\/g, '/') === normalizedTarget) ||
                         keys.find(k => k.toLowerCase().replace(/\\/g, '/').endsWith('/' + normalizedTarget)) ||
                         keys.find(k => k.toLowerCase().endsWith('/' + simpleFilename) || k.toLowerCase() === simpleFilename) ||
                         keys.find(k => {
                           const simpleName = normalizedTarget.split('/').pop();
                           return simpleName ? k.toLowerCase().replace(/\\/g, '/').endsWith('/' + simpleName) : false;
                         });
        if (matchKey) {
          fileEntry = zip.file(matchKey);
        }
      }

      if (!fileEntry) continue;
      
      const htmlContent = await fileEntry.async("string");
      if (!htmlContent) continue;
      
      // Extract title: from <h1>, <h2>, <h3> or <title>, or fallback to generic "Capítulo N"
      let chapterTitle = '';
      const h1Match = htmlContent.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
      const h2Match = htmlContent.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
      const h3Match = htmlContent.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
      
      const pBoldMatch = htmlContent.match(/<p[^>]*class=["'][^"']*bold[^"']*["'][^>]*>([\s\S]*?)<\/p>/i) ||
                         htmlContent.match(/<p[^>]*class=["'][^"']*title[^"']*["'][^>]*>([\s\S]*?)<\/p>/i);
      const titleTagMatch = htmlContent.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      
      if (h1Match) {
        chapterTitle = h1Match[1].replace(/<[^>]+>/g, '').trim();
      } else if (h2Match) {
        chapterTitle = h2Match[1].replace(/<[^>]+>/g, '').trim();
      } else if (h3Match) {
        chapterTitle = h3Match[1].replace(/<[^>]+>/g, '').trim();
      } else if (pBoldMatch) {
        chapterTitle = pBoldMatch[1].replace(/<[^>]+>/g, '').trim();
      } else if (titleTagMatch) {
        chapterTitle = titleTagMatch[1].replace(/<[^>]+>/g, '').trim();
      }
      
      // Clean HTML tags and entities from title
      if (chapterTitle) {
        chapterTitle = chapterTitle
          .replace(/<[^>]+>/g, '')
          .replace(/&nbsp;/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .trim();
      }
      
      if (chapterTitle.length > 80) {
        chapterTitle = chapterTitle.substring(0, 80) + '...';
      }
      
      if (!chapterTitle || chapterTitle.toLowerCase() === 'untitled' || chapterTitle.toLowerCase().includes('index')) {
        chapterTitle = `Capítulo ${index + 1}`;
      }
      
      // Strip tags to get clean plain text
      let bodyText = htmlContent;
      const bodyMatch = htmlContent.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
      if (bodyMatch) {
        bodyText = bodyMatch[1];
      }
      
      // Remove scripts, styles
      bodyText = bodyText.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
      bodyText = bodyText.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
      
      // Replace tags with spacing/newlines and strip rest of tags
      let plainText = bodyText
        .replace(/<\/p>/gi, '\n\n')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/div>/gi, '\n')
        .replace(/<\/h[1-6]>/gi, '\n\n')
        .replace(/<[^>]+>/g, '') // remove all tags
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&ldquo;/g, '"')
        .replace(/&rdquo;/g, '"')
        .replace(/&lsquo;/g, "'")
        .replace(/&rsquo;/g, "'")
        .replace(/&ndash;/g, '-')
        .replace(/&mdash;/g, '—')
        .replace(/&ordm;/g, 'º')
        .replace(/&orda;/g, 'ª')
        .replace(/\r\n/g, '\n')
        .replace(/\n\s*\n\s*\n+/g, '\n\n') // clean up multiple blank lines
        .trim();
        
      if (plainText.length > 5) {
        const words = plainText.split(/\s+/).filter(Boolean).length;
        chapters.push({
          title: chapterTitle,
          content: plainText,
          wordCount: words
        });
      }
    }
  }

  // Backup absolute scan in case the spinal reading order returned 0 readable chapters
  if (chapters.length === 0) {
    console.warn("[EPUB Parser] Nenhuma seção de leitura detectada na manifest/spine. Executando varredura integral de arquivos HTML no repositório ZIP...");
    const keys = Object.keys(zip.files).sort();
    let fallbackIndex = 0;
    
    for (const key of keys) {
      const isHtmlFile = key.endsWith('.xhtml') || key.endsWith('.html') || key.endsWith('.htm') || key.endsWith('.xml');
      const fileItem = zip.file(key);
      
      if (isHtmlFile && fileItem && !fileItem.dir) {
        const htmlContent = await fileItem.async("string");
        if (!htmlContent || htmlContent.trim().length === 0) continue;
        
        let chapterTitle = '';
        const h1Match = htmlContent.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
        const h2Match = htmlContent.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
        const h3Match = htmlContent.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
        const pBoldMatch = htmlContent.match(/<p[^>]*class=["'][^"']*bold[^"']*["'][^>]*>([\s\S]*?)<\/p>/i);
        const titleTagMatch = htmlContent.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        
        if (h1Match) {
          chapterTitle = h1Match[1].replace(/<[^>]+>/g, '').trim();
        } else if (h2Match) {
          chapterTitle = h2Match[1].replace(/<[^>]+>/g, '').trim();
        } else if (h3Match) {
          chapterTitle = h3Match[1].replace(/<[^>]+>/g, '').trim();
        } else if (pBoldMatch) {
          chapterTitle = pBoldMatch[1].replace(/<[^>]+>/g, '').trim();
        } else if (titleTagMatch) {
          chapterTitle = titleTagMatch[1].replace(/<[^>]+>/g, '').trim();
        }
        
        if (chapterTitle) {
          chapterTitle = chapterTitle
            .replace(/<[^>]+>/g, '')
            .replace(/&nbsp;/g, ' ')
            .replace(/&amp;/g, '&')
            .trim();
        }
        
        if (chapterTitle.length > 80) {
          chapterTitle = chapterTitle.substring(0, 80) + '...';
        }
        
        if (!chapterTitle || chapterTitle.toLowerCase() === 'untitled' || chapterTitle.toLowerCase().includes('index')) {
          chapterTitle = `Seção ${fallbackIndex + 1}`;
        }
        
        let bodyText = htmlContent;
        const bodyMatch = htmlContent.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
        if (bodyMatch) {
          bodyText = bodyMatch[1];
        }
        
        // Clean stylesheets/scripts
        bodyText = bodyText.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
        bodyText = bodyText.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
        
        let plainText = bodyText
          .replace(/<\/p>/gi, '\n\n')
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<\/div>/gi, '\n')
          .replace(/<\/h[1-6]>/gi, '\n\n')
          .replace(/<[^>]+>/g, '')
          .replace(/&nbsp;/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&quot;/g, '"')
          .replace(/\r\n/g, '\n')
          .replace(/\n\s*\n\s*\n+/g, '\n\n')
          .trim();
          
        if (plainText.length > 10) {
          const words = plainText.split(/\s+/).filter(Boolean).length;
          // Avoid tiny placeholder fragments
          if (words > 10) {
            chapters.push({
              title: chapterTitle,
              content: plainText,
              wordCount: words
            });
            fallbackIndex++;
          }
        }
      }
    }
  }
  
  return { title, chapters };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware for JSON request body parsing with extended size limits to prevent 413 Payload Too Large
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));
  
  // Middleware for file upload
  app.use(fileUpload());

  // ==========================================
  // CLOUD SQL DATABASE MIGRATION SYSTEM ENDPOINTS
  // ==========================================

  // --- Users Endpoints ---
  app.get("/api/db/users", async (req, res) => {
    try {
      const allUsers = await db.select().from(users).orderBy(desc(users.createdAt));
      res.json(allUsers);
    } catch (error) {
      console.error("Failed to query users from PostgreSQL:", error);
      res.status(500).json({ error: "Failed to query users from database" });
    }
  });

  app.get("/api/db/users/:uid", async (req, res) => {
    try {
      const { uid } = req.params;
      const found = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
      if (found.length > 0) {
        return res.json(found[0]);
      }
      return res.status(404).json({ error: "User profile not found in PostgreSQL" });
    } catch (error) {
      console.error("Failed to query user profile by uid from PostgreSQL:", error);
      res.status(500).json({ error: "Failed to query user from database" });
    }
  });

  app.post("/api/db/users", async (req, res) => {
    try {
      const { profile } = req.body;
      if (!profile || !profile.id) {
        return res.status(400).json({ error: "Missing user profile data or uid" });
      }

      // Upsert using insert...onConflictDoUpdate
      const result = await db.insert(users)
        .values({
          uid: profile.id,
          email: profile.email || null,
          displayName: profile.displayName || null,
          photoURL: profile.photoURL || null,
          subscriptionPlan: profile.subscriptionPlan || null,
          subscriptionExpiresAt: profile.subscriptionExpiresAt || null,
          availableBoostsCount: profile.availableBoostsCount || 0,
          customBadge: profile.customBadge || null,
          purchasedBookIds: profile.purchasedBookIds || [],
          earnings: profile.earnings || 0.0,
          walletBalance: profile.walletBalance !== undefined ? profile.walletBalance : 200.0,
          themePreference: profile.themePreference || 'dark',
          completedBookIds: profile.completedBookIds || [],
          customTitle: profile.customTitle || null,
          premiumActiveMonths: profile.premiumActiveMonths || 0,
          dismissedNotificationIds: profile.dismissedNotificationIds || [],
          bio: profile.bio || null,
          favoriteGenre: profile.favoriteGenre || null,
          subscriptionCancelAtPeriodEnd: !!profile.subscriptionCancelAtPeriodEnd,
          subscriptionId: profile.subscriptionId || null,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: profile.email || null,
            displayName: profile.displayName || null,
            photoURL: profile.photoURL || null,
            subscriptionPlan: profile.subscriptionPlan || null,
            subscriptionExpiresAt: profile.subscriptionExpiresAt || null,
            availableBoostsCount: profile.availableBoostsCount || 0,
            customBadge: profile.customBadge || null,
            purchasedBookIds: profile.purchasedBookIds || [],
            earnings: profile.earnings || 0.0,
            walletBalance: profile.walletBalance !== undefined ? profile.walletBalance : 200.0,
            themePreference: profile.themePreference || 'dark',
            completedBookIds: profile.completedBookIds || [],
            customTitle: profile.customTitle || null,
            premiumActiveMonths: profile.premiumActiveMonths || 0,
            dismissedNotificationIds: profile.dismissedNotificationIds || [],
            bio: profile.bio || null,
            favoriteGenre: profile.favoriteGenre || null,
            subscriptionCancelAtPeriodEnd: !!profile.subscriptionCancelAtPeriodEnd,
            subscriptionId: profile.subscriptionId || null,
          }
        })
        .returning();

      res.json(result[0]);
    } catch (error) {
      console.error("Failed to insert/upsert user profile in PostgreSQL:", error);
      res.status(500).json({ error: "Failed to save user profile in database" });
    }
  });

  app.post("/api/db/users/:uid/update", async (req, res) => {
    try {
      const { uid } = req.params;
      const { updatedProfile } = req.body;
      if (!updatedProfile) {
        return res.status(400).json({ error: "Missing update payload" });
      }

      // Convert clean camelCase payload fields into database set values
      const dbUpdate: Record<string, any> = {};
      if (updatedProfile.email !== undefined) dbUpdate.email = updatedProfile.email;
      if (updatedProfile.displayName !== undefined) dbUpdate.displayName = updatedProfile.displayName;
      if (updatedProfile.photoURL !== undefined) dbUpdate.photoURL = updatedProfile.photoURL;
      if (updatedProfile.subscriptionPlan !== undefined) dbUpdate.subscriptionPlan = updatedProfile.subscriptionPlan;
      if (updatedProfile.subscriptionExpiresAt !== undefined) dbUpdate.subscriptionExpiresAt = updatedProfile.subscriptionExpiresAt;
      if (updatedProfile.availableBoostsCount !== undefined) dbUpdate.availableBoostsCount = updatedProfile.availableBoostsCount;
      if (updatedProfile.customBadge !== undefined) dbUpdate.customBadge = updatedProfile.customBadge;
      if (updatedProfile.purchasedBookIds !== undefined) dbUpdate.purchasedBookIds = updatedProfile.purchasedBookIds;
      if (updatedProfile.earnings !== undefined) dbUpdate.earnings = updatedProfile.earnings;
      if (updatedProfile.walletBalance !== undefined) dbUpdate.walletBalance = updatedProfile.walletBalance;
      if (updatedProfile.themePreference !== undefined) dbUpdate.themePreference = updatedProfile.themePreference;
      if (updatedProfile.completedBookIds !== undefined) dbUpdate.completedBookIds = updatedProfile.completedBookIds;
      if (updatedProfile.customTitle !== undefined) dbUpdate.customTitle = updatedProfile.customTitle;
      if (updatedProfile.premiumActiveMonths !== undefined) dbUpdate.premiumActiveMonths = updatedProfile.premiumActiveMonths;
      if (updatedProfile.dismissedNotificationIds !== undefined) dbUpdate.dismissedNotificationIds = updatedProfile.dismissedNotificationIds;
      if (updatedProfile.bio !== undefined) dbUpdate.bio = updatedProfile.bio;
      if (updatedProfile.favoriteGenre !== undefined) dbUpdate.favoriteGenre = updatedProfile.favoriteGenre;
      if (updatedProfile.subscriptionCancelAtPeriodEnd !== undefined) dbUpdate.subscriptionCancelAtPeriodEnd = !!updatedProfile.subscriptionCancelAtPeriodEnd;
      if (updatedProfile.subscriptionId !== undefined) dbUpdate.subscriptionId = updatedProfile.subscriptionId;

      const result = await db.update(users)
        .set(dbUpdate)
        .where(eq(users.uid, uid))
        .returning();

      if (result.length > 0) {
        return res.json(result[0]);
      }
      return res.status(404).json({ error: "User profile not found for partial update" });
    } catch (error) {
      console.error("Failed to partially update user profile in PostgreSQL:", error);
      res.status(500).json({ error: "Failed to update user profile in database" });
    }
  });

  // --- Books Endpoints ---
  app.get("/api/db/books", async (req, res) => {
    try {
      const { creatorId, isPublic } = req.query;
      let queryBuilder = db.select().from(books);
      
      const filters = [];
      if (creatorId && typeof creatorId === 'string') {
        filters.push(eq(books.creatorId, creatorId));
      }
      if (isPublic === 'true') {
        filters.push(eq(books.isPublic, true));
      }

      let allBooks;
      if (filters.length > 0) {
        allBooks = await queryBuilder.where(and(...filters));
      } else {
        allBooks = await queryBuilder;
      }

      // Sort by creation date in memory or on DB
      allBooks.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      res.json(allBooks);
    } catch (error) {
      console.error("Failed to query books database:", error);
      res.status(500).json({ error: "Failed to retrieve books from database" });
    }
  });

  app.get("/api/db/books/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const found = await db.select().from(books).where(eq(books.id, id)).limit(1);
      if (found.length > 0) {
        return res.json(found[0]);
      }
      res.status(404).json({ error: "Book not found" });
    } catch (error) {
      console.error("Failed to find book in database:", error);
      res.status(500).json({ error: "Failed to retrieve book from database" });
    }
  });

  app.post("/api/db/books", async (req, res) => {
    try {
      const { book } = req.body;
      if (!book || !book.id) {
        return res.status(400).json({ error: "Missing book payload or unique ID" });
      }

      // Safe robust casting to preserve PostgreSQL types perfectly
      const cleanBook = {
        id: String(book.id),
        title: String(book.title || 'Sem Título'),
        genre: String(book.genre || 'Geral'),
        description: String(book.description || ''),
        cover: book.cover ? String(book.cover) : null,
        chapters: Array.isArray(book.chapters) ? book.chapters.map((ch: any) => ({
          title: String(ch.title || 'Sem Título'),
          content: String(ch.content || ''),
          wordCount: typeof ch.wordCount === 'number' ? ch.wordCount : parseInt(ch.wordCount, 10) || 0
        })) : [],
        createdAt: String(book.createdAt || new Date().toISOString()),
        updatedAt: String(book.updatedAt || new Date().toISOString()),
        creatorId: book.creatorId ? String(book.creatorId) : null,
        creatorName: book.creatorName ? String(book.creatorName) : null,
        isPublic: book.isPublic !== undefined ? Boolean(book.isPublic) : true,
        isFeatured: Boolean(book.isFeatured),
        featuredUntil: book.featuredUntil ? String(book.featuredUntil) : null,
        likesCount: typeof book.likesCount === 'number' ? book.likesCount : parseInt(book.likesCount, 10) || 0,
        viewsCount: typeof book.viewsCount === 'number' ? book.viewsCount : parseInt(book.viewsCount, 10) || 0,
        isForSale: Boolean(book.isForSale),
        salePrice: typeof book.salePrice === 'number' ? book.salePrice : parseFloat(book.salePrice) || 0.0,
        salesCount: typeof book.salesCount === 'number' ? book.salesCount : parseInt(book.salesCount, 10) || 0,
        boostedUntil: book.boostedUntil ? String(book.boostedUntil) : null,
        pdfUrl: book.pdfUrl ? String(book.pdfUrl) : null,
      };

      const result = await db.insert(books)
        .values(cleanBook)
        .onConflictDoUpdate({
          target: books.id,
          set: cleanBook
        })
        .returning();

      res.json(result[0]);
    } catch (error) {
      console.error("Failed to save book in PostgreSQL:", error);
      const msg = error instanceof Error ? error.message : String(error);
      res.status(500).json({ error: `Failed to save book in database: ${msg}` });
    }
  });

  app.post("/api/db/books/:id/update", async (req, res) => {
    try {
      const { id } = req.params;
      const { updatedBook } = req.body;
      if (!updatedBook) {
        return res.status(400).json({ error: "Missing update payload" });
      }

      const dbUpdate: Record<string, any> = {};
      if (updatedBook.title !== undefined) dbUpdate.title = String(updatedBook.title || '');
      if (updatedBook.genre !== undefined) dbUpdate.genre = String(updatedBook.genre || '');
      if (updatedBook.description !== undefined) dbUpdate.description = String(updatedBook.description || '');
      if (updatedBook.cover !== undefined) dbUpdate.cover = updatedBook.cover ? String(updatedBook.cover) : null;
      if (updatedBook.chapters !== undefined) dbUpdate.chapters = Array.isArray(updatedBook.chapters) ? updatedBook.chapters.map((ch: any) => ({
        title: String(ch.title || 'Sem Título'),
        content: String(ch.content || ''),
        wordCount: typeof ch.wordCount === 'number' ? ch.wordCount : parseInt(ch.wordCount, 10) || 0
      })) : [];
      if (updatedBook.createdAt !== undefined) dbUpdate.createdAt = String(updatedBook.createdAt || '');
      if (updatedBook.updatedAt !== undefined) dbUpdate.updatedAt = String(updatedBook.updatedAt || '');
      if (updatedBook.creatorId !== undefined) dbUpdate.creatorId = updatedBook.creatorId ? String(updatedBook.creatorId) : null;
      if (updatedBook.creatorName !== undefined) dbUpdate.creatorName = updatedBook.creatorName ? String(updatedBook.creatorName) : null;
      if (updatedBook.isPublic !== undefined) dbUpdate.isPublic = Boolean(updatedBook.isPublic);
      if (updatedBook.isFeatured !== undefined) dbUpdate.isFeatured = Boolean(updatedBook.isFeatured);
      if (updatedBook.featuredUntil !== undefined) dbUpdate.featuredUntil = updatedBook.featuredUntil ? String(updatedBook.featuredUntil) : null;
      if (updatedBook.likesCount !== undefined) dbUpdate.likesCount = typeof updatedBook.likesCount === 'number' ? updatedBook.likesCount : parseInt(updatedBook.likesCount, 10) || 0;
      if (updatedBook.viewsCount !== undefined) dbUpdate.viewsCount = typeof updatedBook.viewsCount === 'number' ? updatedBook.viewsCount : parseInt(updatedBook.viewsCount, 10) || 0;
      if (updatedBook.isForSale !== undefined) dbUpdate.isForSale = Boolean(updatedBook.isForSale);
      if (updatedBook.salePrice !== undefined) dbUpdate.salePrice = typeof updatedBook.salePrice === 'number' ? updatedBook.salePrice : parseFloat(updatedBook.salePrice) || 0.0;
      if (updatedBook.salesCount !== undefined) dbUpdate.salesCount = typeof updatedBook.salesCount === 'number' ? updatedBook.salesCount : parseInt(updatedBook.salesCount, 10) || 0;
      if (updatedBook.boostedUntil !== undefined) dbUpdate.boostedUntil = updatedBook.boostedUntil ? String(updatedBook.boostedUntil) : null;
      if (updatedBook.pdfUrl !== undefined) dbUpdate.pdfUrl = updatedBook.pdfUrl ? String(updatedBook.pdfUrl) : null;

      const result = await db.update(books)
        .set(dbUpdate)
        .where(eq(books.id, id))
        .returning();

      if (result.length > 0) {
        return res.json(result[0]);
      }
      res.status(404).json({ error: "Book not found for partial update" });
    } catch (error) {
      console.error("Failed to partially update book in PostgreSQL:", error);
      res.status(500).json({ error: "Failed to update book in database" });
    }
  });

  app.delete("/api/db/books/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await db.delete(books).where(eq(books.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete book in PostgreSQL:", error);
      res.status(500).json({ error: "Failed to delete book from database" });
    }
  });

  // --- Interactions Endpoints ---
  app.get("/api/db/interactions", async (req, res) => {
    try {
      const { userId, bookId } = req.query;
      const filters = [];
      if (userId && typeof userId === 'string') {
        filters.push(eq(userInteractions.userId, userId));
      }
      if (bookId && typeof bookId === 'string') {
        filters.push(eq(userInteractions.bookId, bookId));
      }

      let results;
      if (filters.length > 0) {
        results = await db.select().from(userInteractions).where(and(...filters));
      } else {
        results = await db.select().from(userInteractions);
      }
      res.json(results);
    } catch (error) {
      console.error("Failed to query user interactions in PostgreSQL:", error);
      res.status(500).json({ error: "Failed to query interactions from database" });
    }
  });

  app.post("/api/db/interactions", async (req, res) => {
    try {
      const { interaction } = req.body;
      if (!interaction || !interaction.id) {
        return res.status(400).json({ error: "Missing interaction payload or id" });
      }

      const result = await db.insert(userInteractions)
        .values({
          id: interaction.id,
          userId: interaction.userId,
          bookId: interaction.bookId,
          type: interaction.type,
          createdAt: interaction.createdAt,
        })
        .onConflictDoUpdate({
          target: userInteractions.id,
          set: {
            userId: interaction.userId,
            bookId: interaction.bookId,
            type: interaction.type,
            createdAt: interaction.createdAt,
          }
        })
        .returning();

      res.json(result[0]);
    } catch (error) {
      console.error("Failed to create user interaction in PostgreSQL:", error);
      res.status(500).json({ error: "Failed to save interaction in database" });
    }
  });

  app.delete("/api/db/interactions/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await db.delete(userInteractions).where(eq(userInteractions.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete user interaction in PostgreSQL:", error);
      res.status(500).json({ error: "Failed to delete interaction from database" });
    }
  });

  // --- Comments Endpoints ---
  app.get("/api/db/comments/all", async (req, res) => {
    try {
      const results = await db.select().from(bookComments);
      // Sort by createdAt desc inside Postgres of in memory
      results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      res.json(results);
    } catch (error) {
      console.error("Failed to query all book comments in PostgreSQL:", error);
      res.status(500).json({ error: "Failed to retrieve comments from database" });
    }
  });

  app.get("/api/db/comments", async (req, res) => {
    try {
      const { bookId, chapterIndex } = req.query;
      if (!bookId || typeof bookId !== 'string') {
        return res.status(400).json({ error: "bookId query parameter is required" });
      }

      const filters = [eq(bookComments.bookId, bookId)];
      if (chapterIndex && typeof chapterIndex === 'string') {
        filters.push(eq(bookComments.chapterIndex, parseInt(chapterIndex, 10)));
      }

      const results = await db.select().from(bookComments).where(and(...filters));
      results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      res.json(results);
    } catch (error) {
      console.error("Failed to query book comments in PostgreSQL:", error);
      res.status(500).json({ error: "Failed to retrieve comments from database" });
    }
  });

  app.post("/api/db/comments", async (req, res) => {
    try {
      const { comment } = req.body;
      if (!comment || !comment.id) {
        return res.status(400).json({ error: "Missing comment payload or id" });
      }

      const result = await db.insert(bookComments)
        .values({
          id: comment.id,
          bookId: comment.bookId,
          chapterIndex: comment.chapterIndex !== undefined && comment.chapterIndex !== null ? comment.chapterIndex : null,
          userId: comment.userId,
          userName: comment.userName,
          userTitle: comment.userTitle || null,
          userPlan: comment.userPlan || null,
          userPhoto: comment.userPhoto || null,
          content: comment.content,
          createdAt: comment.createdAt,
        })
        .onConflictDoUpdate({
          target: bookComments.id,
          set: {
            bookId: comment.bookId,
            chapterIndex: comment.chapterIndex !== undefined && comment.chapterIndex !== null ? comment.chapterIndex : null,
            userId: comment.userId,
            userName: comment.userName,
            userTitle: comment.userTitle || null,
            userPlan: comment.userPlan || null,
            userPhoto: comment.userPhoto || null,
            content: comment.content,
            createdAt: comment.createdAt,
          }
        })
        .returning();

      res.json(result[0]);
    } catch (error) {
      console.error("Failed to save book comment in PostgreSQL:", error);
      res.status(500).json({ error: "Failed to save comment in database" });
    }
  });

  app.delete("/api/db/comments/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await db.delete(bookComments).where(eq(bookComments.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete book comment in PostgreSQL:", error);
      res.status(500).json({ error: "Failed to delete comment from database" });
    }
  });

  // --- Notifications Endpoints ---
  app.get("/api/db/notifications", async (req, res) => {
    try {
      const results = await db.select().from(notifications);
      results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      res.json(results);
    } catch (error) {
      console.error("Failed to query notifications in PostgreSQL:", error);
      res.status(500).json({ error: "Failed to retrieve notifications from database" });
    }
  });

  app.post("/api/db/notifications", async (req, res) => {
    try {
      const { notification } = req.body;
      if (!notification || !notification.id) {
        return res.status(400).json({ error: "Missing notification payload or id" });
      }

      const result = await db.insert(notifications)
        .values({
          id: notification.id,
          title: notification.title,
          content: notification.content,
          createdAt: notification.createdAt,
          senderName: notification.senderName || null,
          senderId: notification.senderId || null,
        })
        .onConflictDoUpdate({
          target: notifications.id,
          set: {
            title: notification.title,
            content: notification.content,
            createdAt: notification.createdAt,
            senderName: notification.senderName || null,
            senderId: notification.senderId || null,
          }
        })
        .returning();

      res.json(result[0]);
    } catch (error) {
      console.error("Failed to save notification in PostgreSQL:", error);
      res.status(500).json({ error: "Failed to save notification in database" });
    }
  });

  app.delete("/api/db/notifications/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await db.delete(notifications).where(eq(notifications.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete notification in PostgreSQL:", error);
      res.status(500).json({ error: "Failed to delete notification from database" });
    }
  });

  // --- Existing Routes ---
  // API Route: Parse EPUB Book file and extract chapters
  app.post("/api/parse-epub", async (req, res) => {
    try {
      if (!req.files || !req.files.file) {
        return res.status(400).json({ error: "Nenhum arquivo enviado" });
      }
      
      const file = req.files.file as any;
      console.log(`Recebido EPUB para análise: ${file.name}`);
      
      const parsed = await parseEpub(file.data);
      console.log(`EPUB analisado com sucesso: "${parsed.title}" com ${parsed.chapters.length} capítulos.`);
      
      return res.json({
        title: parsed.title,
        chapters: parsed.chapters
      });
    } catch (e: any) {
      console.error("EPUB parser error:", e);
      return res.status(500).json({ error: e.message || "Erro ao processar o arquivo EPUB" });
    }
  });

  // API Route: Proxy for PDF to fix CORS
  app.get("/api/pdf-proxy", async (req, res) => {
    const { url } = req.query;
    if (!url || typeof url !== 'string') {
      return res.status(400).send("PDF URL inválido ou ausente");
    }
    try {
      const response = await axios.get(url, { responseType: 'arraybuffer' });
      res.setHeader("Content-Type", "application/pdf");
      res.send(Buffer.from(response.data));
    } catch (error) {
      console.error("PDF Proxy error:", error);
      res.status(500).send("Erro ao carregar o PDF");
    }
  });

  // API Route: Check payment system status / credentials with actual token validation (Stripe / Mercado Pago)
  app.get("/api/payment-status", async (req, res) => {
    const stripeToken = process.env.STRIPE_SECRET_KEY;
    const mpToken = process.env.MERCADO_PAGO_ACCESS_TOKEN;

    if (stripeToken) {
      try {
        const stripe = getStripe();
        const account = await stripe.accounts.retrieve();
        return res.json({
          configured: true,
          gateway: "Stripe",
          valid: true,
          nickname: account.settings?.dashboard?.display_name || "Stripe Account",
          email: account.email || "N/A",
          country_id: account.country || "N/A",
          site_id: account.id,
          message: `Chave do Stripe ativa e verificada com sucesso para a conta ${account.email || account.settings?.dashboard?.display_name || ''}! ✅`
        });
      } catch (error: any) {
        console.error("Erro ao validar token com Stripe:", error.message);
        return res.json({
          configured: true,
          gateway: "Stripe",
          valid: false,
          error_details: error.message,
          message: `A chave de acesso do Stripe (STRIPE_SECRET_KEY) foi configurada, mas o Stripe retornou um erro: ${error.message}.`
        });
      }
    }

    if (!mpToken) {
      return res.json({
        configured: false,
        valid: false,
        message: "Nenhuma credencial de pagamento configurada no servidor (MERCADO_PAGO_ACCESS_TOKEN ou STRIPE_SECRET_KEY)."
      });
    }

    try {
      const response = await axios.get("https://api.mercadopago.com/users/me", {
        headers: {
          Authorization: `Bearer ${mpToken}`
        },
        timeout: 5000
      });

      const data = response.data;
      res.json({
        configured: true,
        gateway: "Mercado Pago",
        valid: true,
        nickname: data.nickname || "N/A",
        email: data.email || "N/A",
        country_id: data.country_id || "N/A",
        site_id: data.site_id || "N/A",
        message: `Token do Mercado Pago ativo e verificado com sucesso para a conta ${data.nickname || data.email || ''}! ✅`
      });
    } catch (error: any) {
      console.error("Erro ao validar token com Mercado Pago:", error.response?.data || error.message);
      const errorMsg = error.response?.data?.message || error.message;
      res.json({
        configured: true,
        gateway: "Mercado Pago",
        valid: false,
        error_details: errorMsg,
        message: `A chave de acesso foi configurada, mas o Mercado Pago retornou um erro de validação: ${errorMsg}.`
      });
    }
  });

  // API Route: Create Checkout Session (Stripe / Mercado Pago)
  app.post("/api/create-checkout-session", async (req, res) => {
    try {
      const { userId, email, type, months, bookId, bookTitle, price, origin: clientOrigin } = req.body;
      if (type === "subscription" && !FEATURES_CONFIG.enablePlanSales) {
        return res.status(403).json({ error: "A venda de novos planos está temporariamente suspensa." });
      }

      if (!userId) {
        return res.status(400).json({ error: "O parâmetro userId é obrigatório." });
      }

      if (!price || price <= 0) {
        return res.status(400).json({ error: "O preço deve ser superior a zero." });
      }

      const sessionName = type === "subscription" 
        ? ((Number(price) === 1.50 || Number(price) === 1.00) ? "Premium Club - Plano de Teste (Sandbox)" : `Premium Club - ${months === 1 ? "Mensal" : months === 3 ? "Trimestral" : "Anual"}`) 
        : type === "promote"
          ? `Impulsionamento Premium: ${bookTitle || "Obra Literária"}`
          : `Livro Digital: ${bookTitle || "Obra Única"}`;

      const sessionDesc = type === "subscription"
        ? "Assinatura premium com downloads, TTS de áudio e insígnias ativas."
        : type === "promote"
          ? `Destaque automático na página inicial por ${months || 1} semana(s).`
          : `Acesso permanente para leitura da obra literária.`;

      const host = req.get("host");
      const protocol = req.protocol;
      const baseOrigin = clientOrigin || `${protocol}://${host}`;

      // --- STRIPE INTEGRATION (PREFERRED IF KEY PROVIDED) ---
      const hasStripe = !!process.env.STRIPE_SECRET_KEY;
      if (hasStripe) {
        try {
          const stripe = getStripe();
          
          let checkoutSessionParams: any;
          const successUrl = `${baseOrigin}/?payment_success=true&type=${type}&months=${months || ""}&bookId=${bookId || ""}&price=${price}&session_id={CHECKOUT_SESSION_ID}`;
          const cancelUrl = `${baseOrigin}/?payment_cancelled=true`;

          if (type === "subscription") {
            const resolvedPrice = Number(price);
            checkoutSessionParams = {
              payment_method_types: ["card"],
              line_items: [
                {
                  price_data: {
                    currency: "brl",
                    product_data: {
                      name: sessionName,
                      description: sessionDesc,
                    },
                    unit_amount: Math.round(resolvedPrice * 100),
                    recurring: {
                      interval: "month",
                      interval_count: Number(months) || 1,
                    },
                  },
                  quantity: 1,
                },
              ],
              mode: "subscription",
              success_url: successUrl,
              cancel_url: cancelUrl,
              metadata: {
                userId,
                email: email || "",
                type,
                months: String(months || 1),
                price: String(price),
              },
            };
          } else {
            const resolvedPrice = Number(price);
            checkoutSessionParams = {
              payment_method_types: ["card"],
              line_items: [
                {
                  price_data: {
                    currency: "brl",
                    product_data: {
                      name: sessionName,
                      description: sessionDesc,
                    },
                    unit_amount: Math.round(resolvedPrice * 100),
                  },
                  quantity: 1,
                },
              ],
              mode: "payment",
              success_url: successUrl,
              cancel_url: cancelUrl,
              metadata: {
                userId,
                email: email || "",
                type,
                bookId: bookId || "",
                price: String(price),
              },
            };
          }

          const session = await stripe.checkout.sessions.create(checkoutSessionParams);
          console.log(`Stripe: Session criada com sucesso: ${session.id}`);
          return res.json({ url: session.url, sessionId: session.id });
        } catch (stripeErr: any) {
          console.error("Erro interno do Stripe ao criar checkout:", stripeErr.message);
          return res.status(500).json({
            error: "Falha ao iniciar pagamento recorrente/pontual com Stripe.",
            details: `Erro retornado pelo Stripe: ${stripeErr.message}.`
          });
        }
      }

      // --- MERCADO PAGO INTEGRATION ---
      const mpAccessToken = process.env.MERCADO_PAGO_ACCESS_TOKEN;
      if (!mpAccessToken) {
        return res.status(500).json({
          error: "Credenciais de pagamento ausentes.",
          details: "A chave de acesso do Stripe (STRIPE_SECRET_KEY) ou do Mercado Pago (MERCADO_PAGO_ACCESS_TOKEN) não está configurada no painel de Configurações > Secrets.",
        });
      }

      try {
        const successUrl = `${baseOrigin}/?payment_success=true&type=${type}&months=${months || ""}&bookId=${bookId || ""}&price=${price}`;
        const cancelUrl = `${baseOrigin}/?payment_cancelled=true`;

        if (type === "subscription") {
          console.log("Iniciando criação de assinatura recorrente (Preapproval) no Mercado Pago:", { name: sessionName, price });

          // Mercado Pago's subscription (Preapproval) requires a payer email.
          // We use the user's logged email if passed (so it matches their payment account), otherwise a generated one.
          const payerEmail = (email && email.includes("@")) 
            ? email 
            : `${userId.substring(0, 10)}@live-reader-mp.com`;

          const preapprovalResponse = await axios.post("https://api.mercadopago.com/preapproval", {
            reason: sessionName,
            external_reference: userId,
            payer_email: payerEmail,
            auto_recurring: {
              frequency: 1,
              frequency_type: "months",
              transaction_amount: Number(price),
              currency_id: "BRL"
            },
            back_url: successUrl,
            status: "pending"
          }, {
            headers: {
              Authorization: `Bearer ${mpAccessToken}`,
              "Content-Type": "application/json"
            }
          });

          const checkoutUrl = preapprovalResponse.data.init_point;
          const preapprovalId = preapprovalResponse.data.id;

          console.log(`Preapproval assinaturas criada com sucesso no Mercado Pago: ${preapprovalId}`);
          return res.json({ url: checkoutUrl, sessionId: preapprovalId });
        } else {
          console.log("Iniciando criação de preferência de pagamento pontual no Mercado Pago:", { name: sessionName, price });

          const response = await axios.post("https://api.mercadopago.com/checkout/preferences", {
            items: [
              {
                id: type,
                title: sessionName,
                description: sessionDesc,
                quantity: 1,
                currency_id: "BRL",
                unit_price: Number(price)
              }
            ],
            back_urls: {
              success: successUrl,
              failure: cancelUrl,
              pending: successUrl
            },
            auto_return: "approved",
            external_reference: userId
          }, {
            headers: {
              Authorization: `Bearer ${mpAccessToken}`,
              "Content-Type": "application/json"
            }
          });

          // init_point é o link de checkout do Mercado Pago
          const checkoutUrl = response.data.init_point;
          const preferenceId = response.data.id;

          console.log(`Preferência pontual criada com sucesso no Mercado Pago: ${preferenceId}`);
          return res.json({ url: checkoutUrl, sessionId: preferenceId });
        }
      } catch (mpErr: any) {
        console.error("Erro interno do Mercado Pago ao criar checkout:", mpErr.response?.data || mpErr.message);
        const mpDetails = mpErr.response?.data ? JSON.stringify(mpErr.response.data) : mpErr.message;
        return res.status(500).json({
          error: "Falha ao iniciar pagamento recorrente/pontual com Mercado Pago.",
          details: `Erro retornado pelo Mercado Pago: ${mpDetails}. Verifique se seu MERCADO_PAGO_ACCESS_TOKEN está correto e ativo.`
        });
      }
    } catch (error: any) {
      console.error("Erro ao criar sessão de checkout:", error);
      res.status(500).json({ error: "Falha ao iniciar pagamento.", details: error.message });
    }
  });

  // API Route: Verify a specific Checkout Session to confirm real payment status
  app.post("/api/verify-checkout-session", async (req, res) => {
    try {
      const { sessionId, type } = req.body;
      if (!sessionId) {
        return res.status(400).json({ error: "O parâmetro sessionId é obrigatório." });
      }

      // --- STRIPE VERIFICATION ---
      if (sessionId.startsWith("cs_") || (process.env.STRIPE_SECRET_KEY && !sessionId.toString().includes("-"))) {
        try {
          const stripe = getStripe();
          console.log(`Stripe: Verificando status da sessão: ${sessionId}`);
          const session = await stripe.checkout.sessions.retrieve(sessionId);
          
          if (session.payment_status === "paid") {
            console.log(`Stripe: Sessão confirmada com sucesso: ${sessionId}`);
            return res.json({ verified: true, status: "paid" });
          } else {
            console.log(`Stripe: Pagamento pendente ou cancelado para a sessão: ${sessionId}`);
            return res.json({ verified: false, status: "pending" });
          }
        } catch (stripeVerifyErr: any) {
          console.error("Erro ao verificar pagamento no Stripe:", stripeVerifyErr.message);
          if (sessionId.startsWith("cs_")) {
            return res.status(500).json({
              error: "Falha ao verificar transação no Stripe.",
              details: stripeVerifyErr.message
            });
          }
        }
      }

      // --- MERCADO PAGO VERIFICATION ---
      const mpAccessToken = process.env.MERCADO_PAGO_ACCESS_TOKEN;
      if (!mpAccessToken) {
        return res.status(500).json({ error: "Chave de acesso do Mercado Pago não configurada no servidor." });
      }

      // Try verifying the Preapproval subscription first if it's a subscription or has corresponding ID
      if (type === "subscription" || sessionId.toString().includes("-")) {
        try {
          console.log(`Mercado Pago: Verificando status da pré-aprovação/assinatura recorrente: ${sessionId}`);
          const preapprovalRes = await axios.get(`https://api.mercadopago.com/preapproval/${sessionId}`, {
            headers: {
              Authorization: `Bearer ${mpAccessToken}`
            }
          });

          const status = preapprovalRes.data?.status;
          console.log(`Mercado Pago: Status retornado da pré-aprovação: ${status}`);

          if (status === "authorized" || status === "active" || status === "approved") {
            console.log(`Mercado Pago: Assinatura recorrente autorizada e confirmada: ${sessionId}`);
            return res.json({ verified: true, status: "paid" });
          }
        } catch (mpPreapprovalErr: any) {
          console.warn("Retrying with legacy payment search (preapproval status check returned error):", mpPreapprovalErr.response?.data || mpPreapprovalErr.message);
        }
      }

      try {
        console.log(`Mercado Pago: Verificando status de pagamentos pontuais para a preferência: ${sessionId}`);
        const paymentsRes = await axios.get(`https://api.mercadopago.com/v1/payments/search?preference_id=${sessionId}`, {
          headers: {
            Authorization: `Bearer ${mpAccessToken}`
          }
        });

        const results = paymentsRes.data?.results || [];
        console.log(`Mercado Pago: Encontrados ${results.length} pagamentos para a preferência.`);

        // Um pagamento está aprovado se o status for "approved"
        const isPaid = results.some((p: any) => p.status === "approved");

        if (isPaid) {
          console.log(`Mercado Pago: Pagamento confirmado com sucesso para a preferência: ${sessionId}`);
          return res.json({ verified: true, status: "paid" });
        } else {
          console.log(`Mercado Pago: O pagamento ainda está pendente ou não foi finalizado para a preferência: ${sessionId}`);
          return res.json({ verified: false, status: "pending" });
        }
      } catch (mpVerifyErr: any) {
        console.error("Erro ao verificar pagamento no Mercado Pago:", mpVerifyErr.response?.data || mpVerifyErr.message);
        return res.status(500).json({
          error: "Falha ao verificar transação no Mercado Pago.",
          details: mpVerifyErr.response?.data ? JSON.stringify(mpVerifyErr.response.data) : mpVerifyErr.message
        });
      }
    } catch (error: any) {
      console.error("Erro ao verificar sessão de checkout:", error);
      res.status(500).json({ error: "Falha ao verificar transação.", details: error.message });
    }
  });

  // API Route: Cancel a recurring subscription (Stripe / Mercado Pago)
  app.post("/api/cancel-subscription", async (req, res) => {
    try {
      const { subscriptionId } = req.body;
      if (!subscriptionId) {
        return res.status(400).json({ error: "O parâmetro subscriptionId é obrigatório." });
      }

      // --- STRIPE CANCELLATION ---
      if (subscriptionId.startsWith("cs_") || subscriptionId.startsWith("sub_") || (!subscriptionId.includes("-") && process.env.STRIPE_SECRET_KEY)) {
        try {
          const stripe = getStripe();
          let realSubId = subscriptionId;

          if (subscriptionId.startsWith("cs_")) {
            console.log(`Stripe: Recuperando sessão para encontrar ID da assinatura: ${subscriptionId}`);
            const session = await stripe.checkout.sessions.retrieve(subscriptionId);
            if (session.subscription) {
              realSubId = String(session.subscription);
            } else {
              throw new Error("Não foi encontrada nenhuma assinatura ativa associada a esta sessão de checkout.");
            }
          }

          console.log(`Stripe: Cancelando renovação automática da assinatura: ${realSubId}`);
          await stripe.subscriptions.update(realSubId, {
            cancel_at_period_end: true,
          });

          console.log(`Stripe: Assinatura ${realSubId} cancelada com sucesso para o final do período!`);
          return res.json({ success: true, message: "Assinatura cancelada com sucesso no Stripe (renovação paralizada)." });
        } catch (stripeErr: any) {
          console.error("Erro ao cancelar assinatura no Stripe:", stripeErr.message);
          return res.status(500).json({
            error: "Falha ao cancelar assinatura no Stripe.",
            details: stripeErr.message
          });
        }
      }

      // --- MERCADO PAGO CANCELLATION ---
      const mpAccessToken = process.env.MERCADO_PAGO_ACCESS_TOKEN;
      if (!mpAccessToken) {
        return res.status(500).json({ error: "Chave de acesso do Mercado Pago não configurada no servidor." });
      }

      console.log(`Mercado Pago: Cancelando pré-aprovação/assinatura recorrente: ${subscriptionId}`);
      const response = await axios.put(`https://api.mercadopago.com/preapproval/${subscriptionId}`, {
        status: "cancelled"
      }, {
        headers: {
          Authorization: `Bearer ${mpAccessToken}`,
          "Content-Type": "application/json"
        }
      });

      console.log(`Mercado Pago: Assinatura ${subscriptionId} cancelada com sucesso!`);
      return res.json({ success: true, message: "Assinatura cancelada com sucesso no Mercado Pago." });
    } catch (error: any) {
      console.error("Erro ao cancelar assinatura:", error.response?.data || error.message);
      return res.status(500).json({
        error: "Falha ao cancelar assinatura.",
        details: error.response?.data ? JSON.stringify(error.response.data) : error.message
      });
    }
  });

  // API Route: List ElevenLabs voices (dynamic + fallback)
  app.get("/api/voices", async (req, res) => {
    try {
      const elevenlabs = getElevenLabs();
      const response = await elevenlabs.voices.getAll();
      res.json({ configured: true, voices: response.voices || [] });
    } catch (error: any) {
      console.log("ElevenLabs API key not configured or failed to fetch. Returning fallback standard high-quality voices.");
      res.json({
        configured: !!process.env.ELEVENLABS_API_KEY,
        voices: [
          { voice_id: "ZP7ctTmcovXNUmOj695o", name: "Carla - Calma, Sedutora e Enigmática (Biblioteca)", labels: { language: "pt-BR", gender: "female" } },
          { voice_id: "WrT2M515LQuE5m5EYh0W", name: "James - Narrador Profundo (Biblioteca)", labels: { language: "pt-BR", gender: "male" } },
          { voice_id: "jBpfuIE2acHA8zU7ThTy", name: "Gigi - Narradora Doce (Livre/Free Tier)", labels: { language: "pt-BR", gender: "female" } },
          { voice_id: "nPczCgIiI2sXxxtv4Y6Z", name: "Brian - Clássico (Livre/Free Tier)", labels: { language: "pt-BR", gender: "male" } }
        ]
      });
    }
  });

  // API Route: Generate ElevenLabs Text-to-Speech audio
  app.post("/api/tts", async (req, res) => {
    try {
      const { text, voiceId } = req.body;
      if (!text) {
        return res.status(400).json({ error: "O texto é obrigatório" });
      }

      let elevenlabs;
      try {
        elevenlabs = getElevenLabs();
      } catch (err: any) {
        return res.status(400).json({ 
          error: "A chave API do ElevenLabs não está configurada.", 
          details: "Para habilitar vozes profissionais ultra-realistas com Inteligência Artificial, configure a chave 'ELEVENLABS_API_KEY' nas Configurações da plataforma.",
          configured: false
        });
      }

      let activeVoiceId = voiceId || "ZP7ctTmcovXNUmOj695o";
      console.log(`[Elevenlabs] Gerando áudio de alta qualidade para voz: ${activeVoiceId}`);

      let audioResponse;
      let usedFallback = false;

      try {
        audioResponse = await elevenlabs.textToSpeech.convert(activeVoiceId, {
          text: text,
          modelId: "eleven_multilingual_v2", // Multilingual v2 supports amazing Brazilian Portuguese
          outputFormat: "mp3_44100_128"
        });
      } catch (innerError: any) {
        const errorMsg = innerError?.message || String(innerError);
        console.warn("[ElevenLabs API] Erro na tentativa primária:", errorMsg);

        const isFreePlanRestriction = 
          innerError?.statusCode === 402 || 
          innerError?.status === 402 || 
          errorMsg.includes("402") || 
          errorMsg.toLowerCase().includes("payment_required") ||
          errorMsg.toLowerCase().includes("paid_plan_required") ||
          errorMsg.toLowerCase().includes("free users cannot use library voices");

        if (isFreePlanRestriction) {
          // Fall back gracefully to standard pre-made voices that are allowed on free accounts
          let fallbackVoiceId = "jBpfuIE2acHA8zU7ThTy"; // Standard Gigi
          if (activeVoiceId === "WrT2M515LQuE5m5EYh0W") {
            fallbackVoiceId = "nPczCgIiI2sXxxtv4Y6Z"; // Standard Brian
          }
          console.log(`[Elevenlabs] Restrição de Plano Gratuito ativa para voz de biblioteca. Tentando novamente com voz padrão gratuita permitida: ${fallbackVoiceId}`);
          
          audioResponse = await elevenlabs.textToSpeech.convert(fallbackVoiceId, {
            text: text,
            modelId: "eleven_multilingual_v2",
            outputFormat: "mp3_44100_128"
          });
          usedFallback = true;
        } else {
          // Re-throw if it wasn't a free-tier restriction error (e.g. key issue, quota exceeded, etc.)
          throw innerError;
        }
      }

      res.setHeader("Content-Type", "audio/mpeg");
      if (usedFallback) {
        res.setHeader("X-ElevenLabs-Fallback", "true");
      }
      
      // Handle the stream/buffer response from ElevenLabs Client SDK
      if (typeof (audioResponse as any).pipe === "function") {
        (audioResponse as any).pipe(res);
      } else {
        const audioBuffer = Buffer.isBuffer(audioResponse) 
          ? audioResponse 
          : Buffer.from(audioResponse as any);
        res.setHeader("Content-Length", audioBuffer.length);
        res.send(audioBuffer);
      }
    } catch (error: any) {
      console.error("Erro na síntese de voz ElevenLabs final:", error);
      let errMessage = error?.message || "";
      let errDetails = errMessage;
      let isAuthError = false;

      // Detect ElevenLabs 401/unauthorized errors
      if (
        error?.statusCode === 401 || 
        error?.status === 401 || 
        errMessage.includes("401") || 
        errMessage.toLowerCase().includes("unauthorized") ||
        errMessage.toLowerCase().includes("invalid_api_key") ||
        errMessage.toLowerCase().includes("api key")
      ) {
        isAuthError = true;
        errDetails = "A chave de API do ElevenLabs (ELEVENLABS_API_KEY) configurada é inválida ou expirou. Por favor, configure uma chave ativa nas Configurações da plataforma.";
      }

      res.status(isAuthError ? 401 : 500).json({ 
        error: isAuthError ? "Chave de API Inválida" : "Falha na resposta do serviço ElevenLabs.", 
        details: errDetails,
        configured: !!process.env.ELEVENLABS_API_KEY
      });
    }
  });

  // Vite middleware for assets serving in development
  const isProduction = process.env.NODE_ENV === "production" || fs.existsSync(path.join(process.cwd(), "dist"));

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
