import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const prospects = sqliteTable("prospects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  status: text("status").notNull().default("NEW"),
  phone: text("phone"),
  email: text("email"),
  address: text("address"),
  mapsUrl: text("maps_url"),
  websiteUrl: text("website_url"),
  websiteStatus: text("website_status").notNull().default("UNKNOWN"),
  rating: real("rating"),
  reviewsCount: integer("reviews_count"),
  pitchAngle: text("pitch_angle"),
  demoPageUrl: text("demo_page_url"),
  contactVariant: text("contact_variant"),
  contactedAt: integer("contacted_at"),
  notes: text("notes"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const emails = sqliteTable("emails", {
  id: text("id").primaryKey(),
  prospectId: text("prospect_id")
    .notNull()
    .references(() => prospects.id, { onDelete: "cascade" }),
  direction: text("direction").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  fromAddress: text("from_address").notNull(),
  toAddress: text("to_address").notNull(),
  sentAt: integer("sent_at").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const activities = sqliteTable("activities", {
  id: text("id").primaryKey(),
  prospectId: text("prospect_id")
    .notNull()
    .references(() => prospects.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  message: text("message").notNull(),
  createdAt: integer("created_at").notNull(),
});

/**
 * Un renglón por campo modificado en un PATCH: qué cambió, de qué a qué,
 * quién lo hizo y cuándo. `activities` sigue siendo el log legible; esta tabla
 * es la que permite auditar sin depender de lo que cada agente declara.
 */
export const prospectFieldChanges = sqliteTable("prospect_field_changes", {
  id: text("id").primaryKey(),
  prospectId: text("prospect_id")
    .notNull()
    .references(() => prospects.id, { onDelete: "cascade" }),
  field: text("field").notNull(),
  oldValue: text("old_value"),
  newValue: text("new_value"),
  actor: text("actor").notNull(),
  createdAt: integer("created_at").notNull(),
});

export type ProspectFieldChangeRow = typeof prospectFieldChanges.$inferSelect;

export const loginAttempts = sqliteTable("login_attempts", {
  id: text("id").primaryKey(),
  ip: text("ip").notNull(),
  attemptedAt: integer("attempted_at").notNull(),
});

export type ProspectRow = typeof prospects.$inferSelect;
export type EmailRow = typeof emails.$inferSelect;
export type ActivityRow = typeof activities.$inferSelect;

export const campaignState = sqliteTable("campaign_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export type CampaignStateRow = typeof campaignState.$inferSelect;

export const improvements = sqliteTable("improvements", {
  id: text("id").primaryKey(),
  createdAt: text("created_at").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  basis: text("basis"),
  status: text("status").notNull().default("proposed"),
});

export type ImprovementRow = typeof improvements.$inferSelect;
