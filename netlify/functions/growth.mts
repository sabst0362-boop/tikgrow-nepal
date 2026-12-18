import type { Config, Context } from "@netlify/functions";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { growthEntries } from "../../db/schema.js";
import { cleanInt, cleanText, fail, json, parseId, readJson, requireUser } from "../../lib/api.js";

const columns = {
  id: growthEntries.id,
  recordedOn: growthEntries.recordedOn,
  followers: growthEntries.followers,
  views: growthEntries.views,
  likes: growthEntries.likes,
  posts: growthEntries.posts,
  note: growthEntries.note,
};

export default async (req: Request, context: Context) => {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const { userId } = auth;

  try {
    if (req.method === "GET") {
      const rows = await db
        .select(columns)
        .from(growthEntries)
        .where(eq(growthEntries.userId, userId))
        .orderBy(desc(growthEntries.recordedOn), desc(growthEntries.id))
        .limit(120);
      return json({ entries: rows });
    }

    if (req.method === "POST") {
      const body = await readJson(req);
      if (!body) return fail("Invalid request body.");
      const recordedOn = cleanText(body.recordedOn, 10);
      const today = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(recordedOn) || Number.isNaN(Date.parse(recordedOn)) || recordedOn > today)
        return fail("Choose a valid date that is not in the future.", 422);
      const followers = cleanInt(body.followers);
      const views = cleanInt(body.views ?? 0);
      const likes = cleanInt(body.likes ?? 0);
      const posts = cleanInt(body.posts ?? 0, { max: 500 });
      if (followers === null) return fail("Followers must be a whole number of 0 or more.", 422);
      if (views === null || likes === null || posts === null)
        return fail("Views, likes and posts must be whole numbers of 0 or more.", 422);
      const note = cleanText(body.note, 200);

      const [row] = await db
        .insert(growthEntries)
        .values({ userId, recordedOn, followers, views, likes, posts, note })
        .returning(columns);
      return json({ entry: row }, 201);
    }

    if (req.method === "DELETE") {
      const id = parseId(context.params.id);
      if (id === null) return fail("Unknown entry.", 404);
      const deleted = await db
        .delete(growthEntries)
        .where(and(eq(growthEntries.id, id), eq(growthEntries.userId, userId)))
        .returning({ id: growthEntries.id });
      if (!deleted.length) return fail("Entry not found.", 404);
      return json({ ok: true });
    }

    return fail("Method not allowed", 405);
  } catch (err) {
    console.error("growth api error", err);
    return fail("Something went wrong on our side. Please try again.", 500);
  }
};

export const config: Config = { path: ["/api/growth", "/api/growth/:id"] };
