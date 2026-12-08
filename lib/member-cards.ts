import { createSign } from "node:crypto";

// Live member cards for membership.peacehavenrunclub.com. The club's member
// list lives in a Google Sheet (tab "Cards"); we read it with a service
// account so neither the sheet nor members' photos ever need to be public.
// No Google SDK: a signed JWT swapped for an access token is all we need.

const SCOPES = [
  "https://www.googleapis.com/auth/spreadsheets.readonly",
  "https://www.googleapis.com/auth/drive.readonly",
].join(" ");

const SHEET_TTL_MS = 60_000; // re-read the sheet at most once a minute

export interface MemberCard {
  name: string;
  email: string;
  urn: string;
  status: string; // "First claim" | "Second claim" | "Left" (as typed in the sheet)
  expires: Date | null; // the last day the card is valid
  expiresRaw: string;
  photoId: string | null; // Google Drive file id
  code: string;
}

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env var ${name}`);
  return v;
}

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");

let token: { value: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (token && token.expiresAt - 60_000 > Date.now()) return token.value;

  const email = env("GOOGLE_SERVICE_ACCOUNT_EMAIL");
  // Vercel and .env files often keep the key's newlines as literal "\n".
  const key = env("GOOGLE_PRIVATE_KEY").replace(/\\n/g, "\n");
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: email,
      scope: SCOPES,
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const signature = createSign("RSA-SHA256").update(`${header}.${claims}`).sign(key, "base64url");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${header}.${claims}.${signature}`,
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Google token request failed: ${res.status} ${await res.text()}`);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return token.value;
}

// "31/03/2027" -> 31 March 2027 (UTC midnight, used as a calendar date only).
export function parseUkDate(raw: string): Date | null {
  const m = raw.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [, d, mo, y] = m.map(Number);
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCDate() === d && date.getUTCMonth() === mo - 1 ? date : null;
}

// https://drive.google.com/open?id=FILE_ID (and the /file/d/FILE_ID/ form).
export function driveFileId(link: string): string | null {
  const m = link.match(/[?&]id=([\w-]+)/) ?? link.match(/\/d\/([\w-]+)/);
  return m ? m[1] : null;
}

function rowsToCards(values: string[][]): MemberCard[] {
  const [head = [], ...rows] = values;
  const col = (name: string) => head.findIndex((h) => h.trim().toLowerCase() === name);
  const idx = {
    name: col("name"),
    email: col("email"),
    urn: col("urn"),
    status: col("status"),
    expires: col("expires"),
    photo: col("photo"),
    code: col("code"),
  };
  const cell = (row: string[], i: number) => (i >= 0 ? (row[i] ?? "").trim() : "");
  return rows
    .map((row) => ({
      name: cell(row, idx.name),
      email: cell(row, idx.email),
      urn: cell(row, idx.urn),
      status: cell(row, idx.status),
      expiresRaw: cell(row, idx.expires),
      expires: parseUkDate(cell(row, idx.expires)),
      photoId: driveFileId(cell(row, idx.photo)),
      code: cell(row, idx.code),
    }))
    .filter((c) => c.code);
}

let sheetCache: { cards: MemberCard[]; at: number } | null = null;

export async function getCards(): Promise<MemberCard[]> {
  if (sheetCache && Date.now() - sheetCache.at < SHEET_TTL_MS) return sheetCache.cards;
  const id = env("MEMBER_CARDS_SHEET_ID");
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${encodeURIComponent("Cards!A:I")}?valueRenderOption=FORMATTED_VALUE`,
    { headers: { Authorization: `Bearer ${await getAccessToken()}` }, cache: "no-store" },
  );
  if (!res.ok) throw new Error(`Sheet read failed: ${res.status} ${await res.text()}`);
  const json = (await res.json()) as { values?: string[][] };
  const cards = rowsToCards(json.values ?? []);
  sheetCache = { cards, at: Date.now() };
  return cards;
}

export async function findCard(code: string): Promise<MemberCard | null> {
  let wanted = code.trim();
  try {
    wanted = decodeURIComponent(wanted); // params may arrive still percent-encoded
  } catch {}
  if (!wanted || wanted.length > 100) return null;
  const cards = await getCards();
  return cards.find((c) => c.code === wanted) ?? null;
}

// Today's calendar date in the UK, as UTC midnight so it compares with parseUkDate.
export function ukToday(now = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return new Date(Date.UTC(get("year"), get("month") - 1, get("day")));
}

// Active only for first-claim members on or before their expiry date.
export function isActive(card: MemberCard, now = new Date()): boolean {
  return card.status === "First claim" && !!card.expires && ukToday(now) <= card.expires;
}

export async function fetchDrivePhoto(fileId: string): Promise<Response> {
  return fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
    { headers: { Authorization: `Bearer ${await getAccessToken()}` }, cache: "no-store" },
  );
}
