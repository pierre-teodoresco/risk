// Redirects a sealed blind test token to a fresh 30-second Deezer preview.
import { previewUrl, unseal } from "@/games/blindtest/audio";
export const runtime = "nodejs";
export async function GET(req: Request) {
  const id = unseal(new URL(req.url).searchParams.get("t") ?? "");
  if (!id) return new Response("Not found", { status: 404 });
  try {
    const url = await previewUrl(id);
    if (!url) return new Response("Not found", { status: 404 });
    return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "private, max-age=120" } });
  } catch {
    return new Response("Unavailable", { status: 502 });
  }
}
