import { headers } from "next/headers";
import { Card, Page, PageHeader, Input, Select } from "@rentora/ui";
import { serverGet, serverGetList } from "@/lib/server-api";
import { DeskForm, AssetLabel } from "@/components/admin/desk-form";
import type { Booking, Product } from "@/lib/types";
type Unit = {
  id: string;
  serial: string;
  productId: string;
  product: { name: string };
  bookingId: string | null;
  booking: { bookingNo: string } | null;
};
export default async function Assets({
  searchParams,
}: {
  searchParams: Promise<{ unit?: string }>;
}) {
  const { unit } = await searchParams;
  const [assets, products, bookings, h] = await Promise.all([
    serverGet<Unit[]>("/desk/assets"),
    serverGet<Product[]>("/catalog/products"),
    serverGetList<Booking>("/bookings?take=100"),
    headers(),
  ]);
  const origin = (h.get("x-forwarded-proto") || "https") + "://" + h.get("host");
  return (
    <Page>
      <PageHeader
        title="Asset register"
        description="Label individual units within existing stock. Scan a label to open its allocation."
      />
      <Card className="mb-6">
        <DeskForm operation="register" label="Register unit">
          <Select
            name="productId"
            label="Product"
            required
            options={products.map((p) => ({ value: p.id, label: p.name }))}
          />
          <Input name="serial" label="Serial number" required />
        </DeskForm>
      </Card>
      {unit && (
        <a className="text-signal" href="/admin/assets">
          Show all assets
        </a>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {assets
          .filter((a) => !unit || a.id === unit)
          .map((a) => (
            <Card key={a.id} className="space-y-4">
              <div className="flex gap-4">
                <AssetLabel url={origin + "/admin/assets?unit=" + a.id} />
                <div>
                  <h2>{a.product.name}</h2>
                  <p className="font-mono text-signal">{a.serial}</p>
                  {a.booking?.bookingNo ?? "Unassigned"}
                </div>
              </div>
              <DeskForm
                operation="assign"
                id={a.id}
                label={a.bookingId ? "Check in" : "Assign to booking"}
              >
                {!a.bookingId && (
                  <Select
                    label="Open booking"
                    name="bookingId"
                    required
                    placeholder="Choose booking"
                    options={bookings
                      .filter(
                        (b) =>
                          !b.isTest &&
                          ["pending", "fully_paid", "deposit_paid", "out_for_delivery"].includes(
                            b.statusKey,
                          ) &&
                          b.items.some((i) => i.productId === a.productId),
                      )
                      .map((b) => ({ label: b.bookingNo + " · " + b.customerName, value: b.id }))}
                  />
                )}
              </DeskForm>
              <details>
                <summary className="cursor-pointer">Schedule cleaning or maintenance</summary>
                <p className="my-3 text-xs">
                  Blocks only this unit. Manage downtime on the product’s availability tab.
                </p>
                <DeskForm operation="maintenance" id={a.productId} label="Block dates">
                  <input type="hidden" name="unitId" value={a.id} />
                  <Input name="start" type="date" label="From" required />
                  <Input name="end" type="date" label="To" required />
                  <Input
                    label="Reason"
                    name="reason"
                    defaultValue={"Maintenance · " + a.serial}
                    required
                  />
                </DeskForm>
              </details>
            </Card>
          ))}
      </div>
    </Page>
  );
}
