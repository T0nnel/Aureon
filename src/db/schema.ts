import { pgTable, uuid, text, timestamp, boolean, varchar, integer, index, uniqueIndex } from "drizzle-orm/pg-core";

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: varchar("slug", { length: 255 }).unique().notNull(),
  industry: text("industry"),
  size: text("size"),
  onboarded: boolean("onboarded").default(false).notNull(),
  subscriptionStatus: text("subscription_status").default("active"), // active, past_due, cancelled
  plan: text("plan").default("trial"), // trial, starter, pro, enterprise
  trialStartedAt: timestamp("trial_started_at"),
  trialEndsAt: timestamp("trial_ends_at"),
  providerCustomerId: varchar("provider_customer_id", { length: 255 }),
  providerSubscriptionId: varchar("provider_subscription_id", { length: 255 }),
  currentPeriodEnd: timestamp("current_period_end"),
  novaCustomRules: text("nova_custom_rules"),
  whiteLabelEmails: boolean("white_label_emails").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const users = pgTable("users", {
  id: uuid("id").primaryKey(), // Usually mapped to Supabase auth.users id
  email: text("email").notNull().unique(),
  name: text("name"),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const organizationMembers = pgTable("organization_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  role: text("role").notNull().default("member"), // owner, admin, member
});

export const invites = pgTable("invites", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  email: text("email").notNull(),
  role: text("role").notNull().default("member"),
  token: varchar("token", { length: 255 }).unique().notNull(),
  status: text("status").default("pending").notNull(), // pending, accepted, expired
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const clients = pgTable("clients", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  email: text("email"),
  company: text("company"),
  status: text("status").default("active"),
  externalId: varchar("external_id", { length: 255 }),
  externalProvider: varchar("external_provider", { length: 50 }),
  externalUpdatedAt: timestamp("external_updated_at"),
  syncSource: varchar("sync_source", { length: 50 }).default("manual"),
}, (table) => ({
  orgIdx: index("clients_org_idx").on(table.organizationId),
  externalIdx: index("clients_external_idx").on(table.externalProvider, table.externalId),
}));

export const recurringInvoices = pgTable("recurring_invoices", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "cascade" }).notNull(),
  
  title: text("title").notNull(),
  status: text("status").default("active").notNull(), // active, paused, cancelled, completed
  
  scheduleType: varchar("schedule_type", { length: 50 }).notNull(), // monthly, weekly, biweekly, quarterly, yearly
  scheduleDay: integer("schedule_day"), // e.g., 1-31 for monthly
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date"),
  timezone: varchar("timezone", { length: 100 }).default("UTC").notNull(),
  
  currency: varchar("currency", { length: 3 }).default("USD").notNull(),
  lineItems: text("line_items").notNull(), // JSON array
  subtotal: integer("subtotal").notNull(), // in cents
  tax: integer("tax").default(0).notNull(), // in cents
  discount: integer("discount").default(0).notNull(), // in cents
  total: integer("total").notNull(), // in cents
  
  paymentTerms: varchar("payment_terms", { length: 50 }).default("due_on_receipt").notNull(),
  notes: text("notes"),
  customerMessage: text("customer_message"),
  
  autoSend: boolean("auto_send").default(false).notNull(),
  quickbooksCustomerId: varchar("quickbooks_customer_id", { length: 255 }),
  
  nextInvoiceDate: timestamp("next_invoice_date").notNull(),
  lastGeneratedDate: timestamp("last_generated_date"),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  orgIdx: index("recurring_invoices_org_idx").on(table.organizationId),
  statusIdx: index("recurring_invoices_status_idx").on(table.organizationId, table.status),
  nextDateIdx: index("recurring_invoices_next_date_idx").on(table.nextInvoiceDate),
}));

export const invoices = pgTable("invoices", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "cascade" }).notNull(),
  recurringInvoiceId: uuid("recurring_invoice_id").references(() => recurringInvoices.id, { onDelete: "set null" }),
  billingPeriod: varchar("billing_period", { length: 100 }), // e.g. "2026-09"
  
  invoiceNumber: text("invoice_number").notNull(),
  currency: varchar("currency", { length: 3 }).default("USD").notNull(),
  lineItems: text("line_items"), // JSON array (historical snapshot)
  subtotal: integer("subtotal"), // cents
  tax: integer("tax"), // cents
  discount: integer("discount"), // cents
  amount: integer("amount").notNull(), // total in cents
  
  notes: text("notes"),
  customerMessage: text("customer_message"),
  
  issueDate: timestamp("issue_date").notNull(),
  dueDate: timestamp("due_date").notNull(),
  paidAt: timestamp("paid_at"),
  
  // Generation State Machine: scheduled, processing, validated, created_locally, syncing, synced, ready_for_review, draft, sent, paid, overdue, failed
  status: text("status").default("draft").notNull(), 
  
  sendMethod: varchar("send_method", { length: 50 }), // USER, AUTOMATION
  
  // External sync state
  externalId: varchar("external_id", { length: 255 }),
  externalProvider: varchar("external_provider", { length: 50 }),
  externalUpdatedAt: timestamp("external_updated_at"),
  syncSource: varchar("sync_source", { length: 50 }).default("manual"),
  syncStatus: varchar("sync_status", { length: 50 }), // pending, synced, failed
  syncAttemptCount: integer("sync_attempt_count").default(0),
  syncLastError: text("sync_last_error"),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  orgIdx: index("invoices_org_idx").on(table.organizationId),
  statusIdx: index("invoices_status_idx").on(table.organizationId, table.status),
  dueDateIdx: index("invoices_due_date_idx").on(table.dueDate),
  externalIdx: index("invoices_external_idx").on(table.externalProvider, table.externalId),
  // Database-level Idempotency for recurring invoices
  idempotencyIdx: uniqueIndex("invoices_idempotency_idx").on(table.organizationId, table.recurringInvoiceId, table.billingPeriod),
}));

export const aiAgents = pgTable("ai_agents", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  configuration: text("configuration"), // JSON string
  status: text("status").default("active"),
});

export const aiTasks = pgTable("ai_tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  agentId: uuid("agent_id").references(() => aiAgents.id, { onDelete: "cascade" }).notNull(),
  type: text("type").notNull(),
  status: text("status").default("pending"),
  input: text("input"), // JSON string
  output: text("output"), // JSON string
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const approvalRequests = pgTable("approval_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  taskId: uuid("task_id").references(() => aiTasks.id, { onDelete: "cascade" }), // Made nullable to support cron generated requests
  actionType: text("action_type").notNull(),
  payload: text("payload"), // JSON string
  status: text("status").default("pending"), // pending, approved, rejected, snoozed, sent, failed
  snoozedUntil: timestamp("snoozed_until"),
  idempotencyKey: varchar("idempotency_key", { length: 255 }).unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  orgStatusIdx: index("approvals_org_status_idx").on(table.organizationId, table.status),
  createdAtIdx: index("approvals_created_at_idx").on(table.createdAt),
}));

export const activities = pgTable("activities", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  agentId: uuid("agent_id").references(() => aiAgents.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  description: text("description").notNull(),
  metadata: text("metadata"), // JSON string
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const paymentPromises = pgTable("payment_promises", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  clientId: uuid("client_id").references(() => clients.id, { onDelete: "cascade" }).notNull(),
  invoiceId: uuid("invoice_id").references(() => invoices.id, { onDelete: "cascade" }).notNull(),
  amount: integer("amount").notNull(), // stored in cents
  expectedPaymentDate: timestamp("expected_payment_date").notNull(),
  status: text("status").default("waiting").notNull(), // waiting, fulfilled, overdue, cancelled
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const recommendations = pgTable("recommendations", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  type: text("type").notNull(), // e.g. HIGH_RISK_INVOICE, PAYMENT_PROMISE_MISSED
  priority: text("priority").notNull(), // CRITICAL, HIGH, MEDIUM, LOW
  title: text("title").notNull(),
  explanation: text("explanation").notNull(), // The humanized explanation from Nova
  suggestedAction: text("suggested_action"), // Action button label e.g., "Review Invoice"
  relatedEntityType: text("related_entity_type"), // 'invoice', 'client'
  relatedEntityId: uuid("related_entity_id"),
  status: text("status").default("active").notNull(), // active, viewed, actioned, dismissed, snoozed
  deduplicationKey: varchar("deduplication_key", { length: 255 }).unique().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  dismissedAt: timestamp("dismissed_at"),
});

export const integrations = pgTable("integrations", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  provider: varchar("provider", { length: 50 }).notNull(),
  status: varchar("status", { length: 50 }).default("disconnected").notNull(),
  externalAccountId: varchar("external_account_id", { length: 255 }),
  externalCompanyName: text("external_company_name"),
  accessTokenEncrypted: text("access_token_encrypted"),
  refreshTokenEncrypted: text("refresh_token_encrypted"),
  tokenExpiresAt: timestamp("token_expires_at"),
  lastSyncedAt: timestamp("last_synced_at"),
  lastSyncStatus: varchar("last_sync_status", { length: 50 }),
  lastSyncError: text("last_sync_error"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// First-party, cookieless visitor analytics for the public site.
// No IP address, user agent or cookie id is stored: `visitorHash` is a daily-rotating
// HMAC of ip + user agent, so a visitor can be counted within a day but never followed
// across days or identified. See src/lib/visitor-analytics.ts.
export const pageViews = pgTable("page_views", {
  id: uuid("id").primaryKey().defaultRandom(),
  path: varchar("path", { length: 128 }).notNull(),
  visitorHash: varchar("visitor_hash", { length: 64 }).notNull(),
  referrerHost: varchar("referrer_host", { length: 255 }), // host only, never the full URL
  utmSource: varchar("utm_source", { length: 100 }),
  country: varchar("country", { length: 2 }),
  device: varchar("device", { length: 10 }).notNull(), // mobile | tablet | desktop
  isEntry: boolean("is_entry").default(false).notNull(), // first page of a visit (referrer is only known here)
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  createdAtIdx: index("page_views_created_at_idx").on(table.createdAt),
  pathIdx: index("page_views_path_created_idx").on(table.path, table.createdAt),
}));
