import { NextRequest, NextResponse } from "next/server";

export function GET(request: NextRequest) {
  const target = request.nextUrl.clone();
  const path = request.nextUrl.searchParams.get("path") ?? "";
  target.pathname = /^\/(product|pages)\/[a-zA-Z0-9_-]+$/.test(path) ? path : "/";
  target.search = "";
  const response = NextResponse.redirect(target);
  const token = request.nextUrl.searchParams.get("ticket");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set("alarent_preview", token ?? "", {
    path: "/",
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "lax",
    maxAge: token ? 1200 : 0,
  });
  return response;
}
