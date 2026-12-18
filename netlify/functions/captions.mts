import type { Config, Context } from "@netlify/functions";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { savedCaptions } from "../../db/schema.js";
import { cleanText, fail, json, parseId, readJson, requireUser } from "../../lib/api.js";

const LANGUAGES = new Set(["Nepali", "Roman Nepali", "English", "Bilingual"]);
const columns = {
  id: savedCaptions.id,
  topic: savedCaptions.topic,
  language: savedCaptions.language,
  content: savedCaptions.content,
  createdAt: savedCaptions.createdAt,
};

export default async (req: Request, context: Context) => {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const { userId } = auth;

  try {
    if (req.method === "GET") {
      const rows = await db
        .select(columns)
        .from(savedCaptions)
        .where(eq(savedCaptions.userId, userId))
        .orderBy(desc(savedCaptions.createdAt))
        .limit(100);
      return json({ captions: rows });
    }

    if (req.method === "POST") {
      const body = await readJson(req);
      if (!body) return fail("Invalid request body.");
      const topic = cleanText(body.topic, 120);
      const content = cleanText(body.content, 1000);
      const language = cleanText(body.language, 20);
      if (!topic) return fail("Add the video topic before saving.", 422);
      if (!content) return fail("There is no caption to save yet.", 422);
      if (!LANGUAGES.has(language)) return fail("Unknown caption language.", 422);

      const [row] = await db.insert(savedCaptions).values({ userId, topic, language, content }).returning(columns);
      return json({ caption: row }, 201);
    }

    if (req.method === "DELETE") {
      const id = parseId(context.params.id);
      if (id === null) return fail("Unknown caption.", 404);
      const deleted = await db
        .delete(savedCaptions)
        .where(and(eq(savedCaptions.id, id), eq(savedCaptions.userId, userId)))
        .returning({ id: savedCaptions.id });
      if (!deleted.length) return fail("Caption not found.", 404);
      return json({ ok: true });
    }

    return fail("Method not allowed", 405);
  } catch (err) {
    console.error("captions api error", err);
    return fail("Something went wrong on our side. Please try again.", 500);
  }
};

export const config: Config = { path: ["/api/captions", "/api/captions/:id"] };
