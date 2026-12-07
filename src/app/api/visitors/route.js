import { Redis } from "@upstash/redis";
import { isVisitorId } from "@/lib/visitors";

export const dynamic = "force-dynamic";

// Local dev and Vercel preview deployments share this database, so only the
// real production site writes to the live set.
const KEY =
  process.env.VERCEL_ENV === "production"
    ? "visitors:unique"
    : "visitors:unique:dev";

// Only crawlers that run JavaScript ever reach POST, so link-preview fetchers
// need no entry. (?<!cu) keeps CUBOT phones, whose model name contains "bot",
// from being skipped.
const CRAWLER_PATTERN = /(?<!cu)bot|crawl|spider|slurp|headless|lighthouse/i;

const NO_STORE = { "Cache-Control": "no-store" };

// Vercel's CDN keeps a successful read for 5 s, so any number of open footers
// cost about one Redis read per 5 s per region, and the count shown is at most
// 5 s old. Vercel strips s-maxage, so browsers do not cache it.
const CDN_SHORT_CACHE = { "Cache-Control": "s-maxage=5" };

let redis;

// Created on first use and only when both env vars exist and the URL is valid,
// so a build or a deploy without them still works and the route answers 503
// instead of throwing.
function getRedis() {
  if (redis) return redis;
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  try {
    redis = new Redis({ url, token });
  } catch {
    // The client throws on a malformed URL (quoted, padded, or a rediss://
    // string). Its error repeats the URL, and a rediss:// string holds the
    // password, so none of it is logged.
    console.error("visitors: the storage URL is not a valid REST URL");
    return null;
  }
  return redis;
}

// The cause of a Redis failure, safe to log. Upstash errors carry the server's
// reason (WRONGPASS, NOPERM, quota) and then the command, which holds the
// visitor id, so the command is cut off. Other errors can quote the request
// headers, token included, so only their network code or name is kept.
function reason(err) {
  if (err?.name === "UpstashError") {
    return err.message.split(", command was:")[0];
  }
  return err?.cause?.code ?? err?.name ?? "unknown error";
}

function respond(body, status = 200, headers = NO_STORE) {
  return Response.json(body, { status, headers });
}

function unavailable() {
  return respond({ count: null }, 503);
}

export async function GET() {
  const db = getRedis();
  if (!db) return unavailable();

  try {
    return respond({ count: await db.scard(KEY) }, 200, CDN_SHORT_CACHE);
  } catch (err) {
    console.error("visitors: could not read the count:", reason(err));
    return unavailable();
  }
}

export async function POST(request) {
  // Browsers label cross-site requests. This keeps other sites' pages from
  // inflating the count; it does not stop scripted requests, which can send
  // any headers they like.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") {
    return respond({ error: "Forbidden" }, 403);
  }

  let id;
  try {
    ({ id } = await request.json());
  } catch {
    return respond({ error: "Invalid JSON body" }, 400);
  }
  if (!isVisitorId(id)) {
    return respond({ error: "Invalid visitor id" }, 400);
  }

  const db = getRedis();
  if (!db) return unavailable();

  // Crawlers get the count but are not recorded as visitors.
  const isCrawler = CRAWLER_PATTERN.test(request.headers.get("user-agent") ?? "");

  try {
    if (isCrawler) {
      return respond({ count: await db.scard(KEY) });
    }
    // One round trip: add this browser, then read the new size.
    const [, count] = await db.pipeline().sadd(KEY, id).scard(KEY).exec();
    return respond({ count });
  } catch (err) {
    console.error("visitors: could not record the visit:", reason(err));
    return unavailable();
  }
}
