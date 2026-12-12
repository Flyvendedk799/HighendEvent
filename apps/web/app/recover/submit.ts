"use server";
import { serverPost } from "@/lib/server-api";
import { str } from "@/lib/actions/action-state";
export async function recover(_: string, data: FormData) {
  const role = str(data, "role"),
    token = str(data, "token");
  try {
    if (token) {
      await serverPost(
        "/auth/reset",
        { role, token, password: str(data, "password") },
        { anonymous: true },
      );
      return "Password updated. You can sign in now.";
    }
    await serverPost(
      "/auth/recover",
      { role, email: str(data, "email"), tenantSlug: str(data, "slug") || undefined },
      { anonymous: true },
    );
  } catch {
    if (token) return "Invalid or expired reset link. Request a new one.";
  }
  return "If your account exists, we’ll email a reset link valid for 30 minutes.";
}
