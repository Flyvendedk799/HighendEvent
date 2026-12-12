import { NextRequest, NextResponse } from "next/server";
import { adminStorefront } from "@/lib/admin-storefront";
import { serverGet } from "@/lib/server-api";
import { requireStaff } from "@/lib/session";

export async function GET(request: NextRequest) {
  await requireStaff();
  const { origin } = await adminStorefront();
  const { token } = await serverGet<{ token: string }>("/store/preview", { cache: "no-store" });
  const url = new URL("/preview", origin);
  url.searchParams.set("ticket", token);
  url.searchParams.set("path", request.nextUrl.searchParams.get("path") || "/");
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
