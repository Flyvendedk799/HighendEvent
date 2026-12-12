import { Page, PageHeader, Card, Button, Input } from "@rentora/ui";
import { serverGet } from "@/lib/server-api";
import type { Booking } from "@/lib/types";
import { getStoreSettings } from "@/lib/actions/store";
export default async function Dispatch({
  searchParams,
}: {
  searchParams: Promise<{ day?: string }>;
}) {
  const store = await getStoreSettings();
  const { day } = await searchParams;
  const date =
    day && /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day))
      ? day
      : new Intl.DateTimeFormat("sv-SE", { timeZone: store.timezone }).format(new Date());
  const rows = await serverGet<(Booking & { assignedUnits: { serial: string }[] })[]>(
    "/desk/dispatch?day=" + date,
  );
  return (
    <Page>
      <PageHeader title="Dispatch" description={"Collections and returns by postcode · " + date} />
      <form className="mb-5 flex items-end gap-3 print:hidden">
        <Input label="Service day" type="date" name="day" defaultValue={date} />
        <Button type="submit">Show runs</Button>
      </form>
      <div className="grid gap-4 lg:grid-cols-2">
        {(["startDate", "endDate"] as const).map((field) => {
          const stops = rows.filter((b) => b[field].startsWith(date));
          return (
            <div key={field} className="space-y-4">
              <h2>
                {field === "startDate" ? "Outbound" : "Returns"} · {stops.length}
              </h2>
              {stops.map((b) => {
                const address = [b.address, b.zipCode, b.city].filter(Boolean).join(" ");
                return (
                  <Card key={b.id} className="break-inside-avoid space-y-2">
                    <a className="text-signal" href={"/admin/bookings/" + b.id}>
                      {b.bookingNo} · {b.customerName}
                    </a>
                    <p>
                      {b.deliveryType} · <a href={"tel:" + b.phone}>{b.phone}</a>
                    </p>
                    {b.deliveryType === "DELIVERY" && (
                      <a
                        className="underline"
                        rel="noreferrer"
                        target="_blank"
                        href={
                          "https://www.google.com/maps/dir/?api=1&destination=" +
                          encodeURIComponent(address)
                        }
                      >
                        {address}
                      </a>
                    )}
                    <p>{b.items.map((i) => i.quantity + " × " + i.nameSnapshot).join(", ")}</p>
                    <p>{b.assignedUnits.map((u) => u.serial).join(", ")}</p>
                  </Card>
                );
              })}
            </div>
          );
        })}
      </div>
    </Page>
  );
}
