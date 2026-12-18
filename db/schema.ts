import { pgTable, serial, text, integer, date, timestamp, index } from "drizzle-orm/pg-core";

// Every row is owned by a Netlify Identity user (the JWT `sub`), never by a client-supplied id.

export const profiles = pgTable("profiles", {
  userId: text("user_id").primaryKey(),
  email: text().notNull(),
  displayName: text("display_name").notNull().default(""),
  tiktokHandle: text("tiktok_handle").notNull().default(""),
  niche: text().notNull().default(""),
  weeklyGoal: integer("weekly_goal").notNull().default(5),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
});

export const growthEntries = pgTable(
  "growth_entries",
  {
    id: serial().primaryKey(),
    userId: text("user_id").notNull(),
    recordedOn: date("recorded_on").notNull(),
    followers: integer().notNull(),
    views: integer().notNull().default(0),
    likes: integer().notNull().default(0),
    posts: integer().notNull().default(0),
    note: text().notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("growth_entries_user_idx").on(t.userId, t.recordedOn)],
);

export const savedCaptions = pgTable(
  "saved_captions",
  {
    id: serial().primaryKey(),
    userId: text("user_id").notNull(),
    topic: text().notNull(),
    language: text().notNull(),
    content: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("saved_captions_user_idx").on(t.userId, t.createdAt)],
);
