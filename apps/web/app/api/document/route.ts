import { serverGet } from "@/lib/server-api";
export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const id = query.get("id"),
    kind = query.get("kind");
  if (!id || !kind || !["receipt", "agreement", "packing", "invoice"].includes(kind))
    return new Response(null, { status: 400 });
  try {
    const { base64 } = await serverGet<{ base64: string }>(
      "/desk/documents/" + encodeURIComponent(id) + "/pdf?kind=" + kind,
      { cache: "no-store" },
    );
    return new Response(new Uint8Array(Buffer.from(base64, "base64")), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "attachment; filename=" + kind + ".pdf",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Document unavailable. Return to the booking and use Print / Save PDF.", {
      status: 503,
    });
  }
}
