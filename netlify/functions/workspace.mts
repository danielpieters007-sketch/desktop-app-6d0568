import { and, eq } from "drizzle-orm";
import type { Config } from "@netlify/functions";
import { getUser } from "@netlify/identity";
import { db } from "../../db/index.js";
import { workspaces } from "../../db/schema.js";
import { isMeasurementData } from "../../public/data-format.js";

const response = (data: unknown, status = 200) => Response.json(data, {
  status,
  headers: { "Cache-Control": "private, no-store" },
});

export default async function workspace(request: Request) {
  if (!["POST", "PUT"].includes(request.method)) return response(null, 405);
  if (request.headers.get("origin") !== new URL(request.url).origin) return response(null, 403);
  const user = await getUser();
  if (!user?.id || request.headers.get("x-workspace-account") !== user.id) return response(null, 401);

  try {
    const account = eq(workspaces.userId, user.id);
    const fields = { data: workspaces.data, revision: workspaces.revision };
    if (request.method === "POST") {
      const [current] = await db.select(fields).from(workspaces).where(account);
      return response(current ?? { data: null, revision: 0 });
    }

    if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return response(null, 415);
    const body = await request.json().catch(() => null);
    const data = body?.data;
    const revision = body?.revision;
    if (!Number.isSafeInteger(revision) || revision < 0 || revision >= 2147483647 || !isMeasurementData(data)) {
      return response(null, 400);
    }

    const saved = revision === 0
      ? await db.insert(workspaces).values({ userId: user.id, data, revision: 1 })
        .onConflictDoNothing().returning({ revision: workspaces.revision })
      : await db.update(workspaces).set({ data, revision: revision + 1 })
        .where(and(account, eq(workspaces.revision, revision))).returning({ revision: workspaces.revision });
    if (saved.length) return response(saved[0]);

    const [current] = await db.select(fields).from(workspaces).where(account);
    return response(current ?? { data: null, revision: 0 }, 409);
  } catch {
    return response(null, 503);
  }
}

export const config: Config = { path: "/api/workspace" };
