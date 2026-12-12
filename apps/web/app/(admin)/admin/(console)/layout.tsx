import { adminStorefront } from "@/lib/admin-storefront";
import { AdminShell } from "@/components/admin-shell";
import { logoutAction } from "@/lib/auth-actions";
import { requireStaff } from "@/lib/session";
import { serverGetList } from "@/lib/server-api";
import type { Booking } from "@/lib/types";

/** Bookings starting or ending today are what staff need to see the moment they log in. */
async function attentionCount(): Promise<number> {
  try {
    const bookings = await serverGetList<Booking>("/bookings", { cache: "no-store" });
    const today = new Date().toISOString().slice(0, 10);
    return bookings.filter(
      (b) =>
        !b.isDeleted &&
        !b.isTest &&
        (b.startDate.slice(0, 10) === today || b.endDate.slice(0, 10) === today),
    ).length;
  } catch {
    return 0;
  }
}

export default async function AdminConsoleLayout({ children }: { children: React.ReactNode }) {
  const session = await requireStaff();
  const [{ bootstrap, origin }, attention] = await Promise.all([
    adminStorefront(),
    attentionCount(),
  ]);

  async function logout() {
    "use server";
    await logoutAction();
  }

  return (
    <AdminShell
      storeName={bootstrap?.store.name ?? "Your store"}
      userName={session.name ?? session.email}
      userEmail={session.email}
      staffRole={session.staffRole ?? "STAFF"}
      attentionCount={attention}
      payoutsReady={bootstrap?.tenant.connectOnboarded ?? false}
      storefrontUrl={bootstrap?.store.visibility === "LIVE" ? origin : "/admin/preview"}
      primaryDomain={bootstrap?.tenant.primaryDomain ?? null}
      logout={logout}
    >
      {children}
    </AdminShell>
  );
}
