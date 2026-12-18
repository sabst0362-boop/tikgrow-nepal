import type { Config } from "@netlify/functions";
import { and, count, desc, eq, gte } from "drizzle-orm";
import { db } from "../../db/index.js";
import { growthEntries, profiles, savedCaptions } from "../../db/schema.js";
import { cleanInt, cleanText, fail, json, readJson, requireUser } from "../../lib/api.js";

async function ensureProfile(userId: string, email: string, name: string) {
  const [row] = await db
    .insert(profiles)
    .values({ userId, email, displayName: name })
    .onConflictDoUpdate({ target: profiles.userId, set: { email, lastSeenAt: new Date() } })
    .returning();
  return row;
}

function publicProfile(p: typeof profiles.$inferSelect) {
  return {
    displayName: p.displayName,
    email: p.email,
    tiktokHandle: p.tiktokHandle,
    niche: p.niche,
    weeklyGoal: p.weeklyGoal,
    memberSince: p.createdAt,
  };
}

export default async (req: Request) => {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const { userId, email, user } = auth;

  try {
    if (req.method === "GET") {
      const profile = await ensureProfile(userId, email, cleanText(user.name, 80));

      const weekAgo = new Date(Date.now() - 6 * 86_400_000).toISOString().slice(0, 10);
      const [latest] = await db
        .select()
        .from(growthEntries)
        .where(eq(growthEntries.userId, userId))
        .orderBy(desc(growthEntries.recordedOn), desc(growthEntries.id))
        .limit(1);
      const weekRows = await db
        .select({ posts: growthEntries.posts })
        .from(growthEntries)
        .where(and(eq(growthEntries.userId, userId), gte(growthEntries.recordedOn, weekAgo)));
      const [{ value: captionCount }] = await db
        .select({ value: count() })
        .from(savedCaptions)
        .where(eq(savedCaptions.userId, userId));
      const [{ value: entryCount }] = await db
        .select({ value: count() })
        .from(growthEntries)
        .where(eq(growthEntries.userId, userId));

      const postsThisWeek = weekRows.reduce((sum, r) => sum + r.posts, 0);
      const engagement = latest && latest.views > 0 ? Math.round((latest.likes / latest.views) * 1000) / 10 : null;

      return json({
        profile: publicProfile(profile),
        summary: {
          followers: latest?.followers ?? null,
          postsThisWeek,
          engagementRate: engagement,
          savedCaptions: captionCount,
          entries: entryCount,
        },
      });
    }

    if (req.method === "PUT") {
      const body = await readJson(req);
      if (!body) return fail("Invalid request body.");
      const displayName = cleanText(body.displayName, 80);
      const handle = cleanText(body.tiktokHandle, 40).replace(/^@+/, "");
      const niche = cleanText(body.niche, 60);
      const weeklyGoal = cleanInt(body.weeklyGoal, { min: 1, max: 50 });
      if (displayName.length < 2) return fail("Display name must be at least 2 characters.", 422);
      if (handle && !/^[A-Za-z0-9._]{2,24}$/.test(handle))
        return fail("TikTok handle can use letters, numbers, dots and underscores (2–24 characters).", 422);
      if (weeklyGoal === null) return fail("Weekly goal must be a whole number between 1 and 50.", 422);

      await ensureProfile(userId, email, displayName);
      const [row] = await db
        .update(profiles)
        .set({ displayName, tiktokHandle: handle, niche, weeklyGoal })
        .where(eq(profiles.userId, userId))
        .returning();
      return json({ profile: publicProfile(row) });
    }

    return fail("Method not allowed", 405);
  } catch (err) {
    console.error("account api error", err);
    return fail("Something went wrong on our side. Please try again.", 500);
  }
};

export const config: Config = { path: "/api/account" };
