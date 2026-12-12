import { requireStaff } from "@/lib/session";
import { QuoteLink } from "@/components/admin/quote-link";
import { Card, Page, PageHeader, Input, Select } from "@rentora/ui";
import { serverGet } from "@/lib/server-api";
import { DeskForm, PrintButton } from "@/components/admin/desk-form";
import type { Booking } from "@/lib/types";
import { money, type Entry } from "@/lib/journal";
import { getStoreSettings } from "@/lib/actions/store";
type Document = Booking & {
  signedName: string;
  signedTerms: string;
  signedAt: string;
  collectedMinor: number;
  refundedMinor: number;
  billingEvents: Entry[];
  assignedUnits: { serial: string }[];
};
export default async function Documents({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const manage = ["MANAGER", "OWNER"].includes((await requireStaff()).staffRole ?? "");
  const [store, b] = await Promise.all([
    getStoreSettings(),
    serverGet<Document>("/desk/documents/" + encodeURIComponent(id)),
  ]);
  const format = (n: number) => money(n, b.currency);
  return (
    <Page className="max-w-4xl">
      <PageHeader
        title={(b.isTest ? "Test booking " : "Invoice INV-") + b.bookingNo}
        description={store.name + " · " + b.createdAt.slice(0, 10)}
        action={<PrintButton />}
      />
      {!b.isTest && process.env.REDIS_URL && (
        <div className="mb-5 flex flex-wrap gap-4 print:hidden">
          {["invoice", "receipt", "packing", "agreement"].map((kind) => (
            <a
              key={kind}
              href={"/api/document?id=" + encodeURIComponent(id) + "&kind=" + kind}
              className="capitalize text-signal"
            >
              {kind} PDF ↓
            </a>
          ))}
        </div>
      )}
      <Card className="mb-5 space-y-4">
        <h2>
          {b.customerName} · {b.email}
        </h2>
        <p>
          {b.address}, {b.zipCode} {b.city}
        </p>
        <p>
          {b.deliveryType} · {b.startDate.slice(0, 10)} – {b.endDate.slice(0, 10)}
        </p>
        {b.items.map((i) => (
          <p key={i.id}>
            {i.quantity} × {i.nameSnapshot} {i.hours ? "· " + i.hours + " hours" : ""}
          </p>
        ))}
        <p>Assigned units · {b.assignedUnits.map((u) => u.serial).join(", ") || "None"}</p>
        <p>
          Tax {format(b.taxMinor)} · Delivery {format(b.deliveryFeeMinor)} · Deposit{" "}
          {format(b.depositMinor)}
        </p>
        <strong>
          Invoice total {format(b.totalMinor)} · Damage {format(b.damageFeeMinor)} · Outstanding{" "}
          {format(b.remainingMinor)}
        </strong>
        {b.source === "MANUAL" && b.statusKey === "pending" && !b.signedAt && !b.isTest && (
          <QuoteLink id={id} />
        )}
        {b.signedTerms && (
          <details open>
            <summary>
              Agreement · {b.signedName} · {b.signedAt}
            </summary>
            <p className="whitespace-pre-wrap">{b.signedTerms}</p>
          </details>
        )}
      </Card>
      <Card className="space-y-3">
        <h2>Transaction history</h2>
        {b.billingEvents.map((e) => (
          <p key={e.id} className="text-sm">
            {e.createdAt.slice(0, 10)} · {e.kind === "credit" ? "Credit note" : e.kind} ·{" "}
            {e.reference} · {format(e.amountMinor)}
          </p>
        ))}
        {manage &&
          !b.isTest &&
          ["returned_good", "returned_damaged"].includes(b.statusKey) &&
          b.depositMinor > b.damageFeeMinor && (
            <div className="print:hidden">
              <p>
                After returning {format(b.depositMinor - b.damageFeeMinor)} offline, record the
                refund and a credit for the full security deposit. Damage charges stay on the
                invoice.
              </p>
              <DeskForm operation="entry" id={id} label="Record deposit release">
                <input type="hidden" name="kind" value="release_deposit" />
                <input
                  type="hidden"
                  name="amount"
                  value={((b.depositMinor - b.damageFeeMinor) / 100).toFixed(2)}
                />
                <Input label="Refund reference" name="reference" required />
              </DeskForm>
            </div>
          )}
        {manage && !b.isTest && (
          <div className="space-y-4 print:hidden">
            <p className="text-sm text-paper-mute">
              Record completed offline transactions only. No money moves here. Use credit notes for
              adjustments. The deposit release action creates its own credit.
            </p>
            <DeskForm operation="entry" id={id} label="Record transaction">
              <Select
                label="Type"
                name="kind"
                options={["payment", "credit", "refund", "cost"].map((value) => ({
                  value,
                  label: value,
                }))}
              />
              <Input
                required
                label={b.currency}
                name="amount"
                type="number"
                step="0.01"
                min="0.01"
              />
              <Input required label="Unique reference" name="reference" />
            </DeskForm>
          </div>
        )}
      </Card>
    </Page>
  );
}
