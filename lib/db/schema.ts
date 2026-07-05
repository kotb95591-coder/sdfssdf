import { pgTable, text, timestamp, boolean, serial, integer } from 'drizzle-orm/pg-core'

// --- Better Auth required tables -------------------------------------------
// Column names are camelCase to match Better Auth's defaults. Do not rename.

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt').defaultNow(),
  updatedAt: timestamp('updatedAt').defaultNow(),
})

// --- App tables ------------------------------------------------------------
// Add your app tables below. Always include a plain `userId` column so queries
// can be scoped per user — the security model depends on this column existing,
// not on a foreign key. Do NOT add a foreign key constraint
// (`.references(() => user.id, ...)`) unless the user explicitly asks for
// foreign keys or referential integrity; FK constraints make iterating on the
// schema harder.
//
// Example:
//
// import { serial } from "drizzle-orm/pg-core"
//
// export const todos = pgTable("todos", {
//   id: serial("id").primaryKey(),
//   userId: text("userId").notNull(),
//   title: text("title").notNull(),
//   completed: boolean("completed").notNull().default(false),
//   createdAt: timestamp("createdAt").notNull().defaultNow(),
// })
//
export const leads = pgTable('leads', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  source: text('source').notNull().default('manual'),
  sourceUrl: text('sourceUrl'),
  title: text('title').notNull(),
  description: text('description'),
  budget: text('budget'),
  clientName: text('clientName'),
  clientContact: text('clientContact'),
  status: text('status').notNull().default('new'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const conversations = pgTable('conversations', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  leadId: integer('leadId'),
  clientName: text('clientName').notNull(),
  clientTelegramId: text('clientTelegramId'),
  clientUsername: text('clientUsername'),
  status: text('status').notNull().default('active'),
  lastMessageAt: timestamp('lastMessageAt').notNull().defaultNow(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  conversationId: integer('conversationId').notNull(),
  // direction: 'incoming' (от клиента) | 'outgoing' (наш ответ)
  direction: text('direction').notNull(),
  content: text('content').notNull(),
  // status: 'received' | 'draft' | 'approved' | 'sent'
  status: text('status').notNull().default('received'),
  isAiGenerated: boolean('isAiGenerated').notNull().default(false),
  telegramMessageId: text('telegramMessageId'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

export const profile = pgTable('profile', {
  userId: text('userId').primaryKey(),
  about: text('about'),
  services: text('services'),
  pricing: text('pricing'),
  tone: text('tone'),
  openrouterKey: text('openrouterKey'),
  telegramBotToken: text('telegramBotToken'),
  webhookSecret: text('webhookSecret'),
  agentEnabled: boolean('agentEnabled').notNull().default(false),
  agentChats: text('agentChats'),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const agentActivity = pgTable('agent_activity', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  chatId: text('chatId').notNull(),
  kind: text('kind').notNull().default('outreach'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

export const attachments = pgTable('attachments', {
  id: serial('id').primaryKey(),
  userId: text('userId').notNull(),
  messageId: integer('messageId'),
  conversationId: integer('conversationId').notNull(),
  fileName: text('fileName').notNull(),
  fileUrl: text('fileUrl').notNull(),
  fileType: text('fileType'),
  fileSize: integer('fileSize'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})
