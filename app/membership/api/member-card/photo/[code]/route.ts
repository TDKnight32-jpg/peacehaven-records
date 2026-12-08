import { fetchDrivePhoto, findCard } from "@/lib/member-cards";

// A member's card photo, fetched from Google Drive with the service account.
// Only served for a code that's on the sheet, and never cached publicly, so
// the Drive file itself never needs to be shared.
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: RouteContext<"/membership/api/member-card/photo/[code]">) {
  const { code } = await ctx.params;
  const card = await findCard(code);
  if (!card?.photoId) return new Response("Not found", { status: 404 });

  const drive = await fetchDrivePhoto(card.photoId);
  if (!drive.ok || !drive.body) return new Response("Photo unavailable", { status: 502 });

  const type = drive.headers.get("content-type") ?? "application/octet-stream";
  if (!type.startsWith("image/")) return new Response("Not an image", { status: 415 });

  return new Response(drive.body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, max-age=300",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
