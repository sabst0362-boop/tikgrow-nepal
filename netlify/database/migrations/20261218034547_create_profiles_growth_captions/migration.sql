CREATE TABLE "growth_entries" (
	"id" serial PRIMARY KEY,
	"user_id" text NOT NULL,
	"recorded_on" date NOT NULL,
	"followers" integer NOT NULL,
	"views" integer DEFAULT 0 NOT NULL,
	"likes" integer DEFAULT 0 NOT NULL,
	"posts" integer DEFAULT 0 NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"user_id" text PRIMARY KEY,
	"email" text NOT NULL,
	"display_name" text DEFAULT '' NOT NULL,
	"tiktok_handle" text DEFAULT '' NOT NULL,
	"niche" text DEFAULT '' NOT NULL,
	"weekly_goal" integer DEFAULT 5 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved_captions" (
	"id" serial PRIMARY KEY,
	"user_id" text NOT NULL,
	"topic" text NOT NULL,
	"language" text NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "growth_entries_user_idx" ON "growth_entries" ("user_id","recorded_on");--> statement-breakpoint
CREATE INDEX "saved_captions_user_idx" ON "saved_captions" ("user_id","created_at");