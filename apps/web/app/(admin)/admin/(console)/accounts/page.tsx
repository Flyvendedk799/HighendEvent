import { Card, Page, PageHeader } from "@rentora/ui";
import { serverGet } from "@/lib/server-api";
import { type Entry, money } from "@/lib/journal";
import { requireStaff } from "@/lib/session";
export default async function Accounts() {
  const user = await requireStaff();
  if (!["OWNER", "MANAGER"].includes(user.staffRole ?? ""))
    return <Page>Owners and managers only.</Page>;
  const [journal, events] = await Promise.all([
    serverGet<Entry[]>("/desk/journal"),
    serverGet<{ id: string; createdAt: string; actorId: string; action: string }[]>(
      "/desk/activity",
    ),
  ]);
  return (
    <Page>
      <PageHeader
        title="Accounts & activity"
        description="All-time recorded transactions, grouped by currency. Cash margin excludes unrecorded costs and tax adjustments."
      />
      <div className="space-y-4">
        {Array.from(new Set(journal.map((e) => e.currency))).map((currency) => {
          const sum = (kind: string) =>
            journal
              .filter((e) => e.kind === kind && e.currency === currency)
              .reduce((n, e) => n + e.amountMinor, 0);
          const net = sum("payment") - sum("refund");
          return (
            <Card key={currency} className="grid gap-4 sm:grid-cols-3">
              {Object.entries({
                "Net invoiced":
                  sum("invoice") + sum("damage") - sum("damage_reversal") - sum("credit"),
                "Net collected": net,
                "Cash less costs": net - sum("cost"),
              }).map(([label, value]) => (
                <div key={label}>
                  <p className="text-sm text-paper-mute">{label}</p>
                  <strong>{money(value, currency)}</strong>
                </div>
              ))}
            </Card>
          );
        })}
        <Card>
          <h2>Danish accounting exports</h2>
          <p className="my-3 text-sm">
            DKK only · inclusive UTC dates. Map clearing accounts for gross transactions. Review
            tax, deposits and voucher numbers before import. Avoid overlapping periods.
          </p>
          <form action="/api/journal" className="grid gap-3 sm:grid-cols-3">
            {["from", "to", "bank", "receivable", "sales", "expense", "first"].map((key, i) => (
              <label key={key} className="text-sm">
                {
                  [
                    "From",
                    "To",
                    "Bank",
                    "Receivables",
                    "Sales clearing",
                    "Expense clearing",
                    "First voucher number",
                  ][i]
                }
                <input
                  className="block w-full border border-line bg-ink p-2"
                  required
                  name={key}
                  type={i < 2 ? "date" : "number"}
                  min={i < 2 ? undefined : 1}
                  max={i < 2 ? undefined : 999999999}
                />
              </label>
            ))}
            <button className="text-signal" name="format" value="economic">
              e-conomic CSV ↓
            </button>
            <button className="text-signal" name="format" value="dinero">
              Dinero CSV ↓
            </button>
          </form>
        </Card>
        <Card>
          <a className="text-signal" href="/api/journal">
            Download accounting CSV ↓
          </a>
          {journal.slice(0, 100).map((e) => (
            <a className="mt-3 block text-sm" key={e.id} href={"/admin/documents/" + e.bookingId}>
              {e.createdAt.slice(0, 10)} · {e.booking?.bookingNo} · {e.reference} · {e.kind} ·{" "}
              {money(e.amountMinor, e.currency)}
            </a>
          ))}
        </Card>
        <Card>
          <h2>Recent staff activity</h2>
          {events.map((e) => (
            <p key={e.id} className="mt-3 break-all font-mono text-xs">
              {e.createdAt.slice(0, 16)} · {e.actorId} · {e.action}
            </p>
          ))}
        </Card>
      </div>
    </Page>
  );
}
