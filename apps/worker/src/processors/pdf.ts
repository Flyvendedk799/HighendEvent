import type { Job } from "bullmq";
import { prisma } from "@rentora/db";
import PDFDocument from "pdfkit";
import type { PdfJobData } from "../queues.js";

// The requesting staff session receives the result over the private queue.
// Never put agreements, customer addresses or invoices into the public media bucket.
export async function processPdf(job: Job<PdfJobData>) {
  const { bookingId, tenantId, kind } = job.data;
  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, tenantId, isDeleted: false, isTest: false },
    include: {
      tenant: {
        select: {
          stores: {
            orderBy: { createdAt: "asc" },
            take: 1,
            select: { name: true, supportEmail: true },
          },
        },
      },
      items: { include: { upsells: true } },
      assignedUnits: true,
      billingEvents: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!booking) throw new Error("Reservation unavailable");
  const store = booking.tenant.stores[0];
  const money = (n: number) => booking.currency + " " + (n / 100).toFixed(2);
  const doc = new PDFDocument({ size: "A4", margin: 52 });
  const pdf = new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.once("error", reject);
    doc.once("end", () => resolve(Buffer.concat(chunks).toString("base64")));
  });
  doc
    .fontSize(22)
    .text(store?.name ?? "Rental")
    .fontSize(10)
    .text(store?.supportEmail ?? "")
    .moveDown(2);
  const title = {
    invoice: "Invoice INV-",
    receipt: "Payment history ",
    packing: "Packing list ",
    agreement: "Rental agreement ",
  }[kind];
  doc
    .fontSize(16)
    .text(title + booking.bookingNo)
    .moveDown()
    .fontSize(11);
  doc
    .text(booking.customerName)
    .text([booking.address, booking.zipCode, booking.city].join(" "))
    .moveDown();
  doc
    .text(
      booking.deliveryType +
        "   " +
        booking.startDate.toISOString().slice(0, 10) +
        " to " +
        booking.endDate.toISOString().slice(0, 10),
    )
    .moveDown();
  for (const item of booking.items) {
    doc.text(
      item.quantity + " x " + item.nameSnapshot + (item.hours ? " (" + item.hours + " hours)" : ""),
    );
    for (const add of item.upsells) doc.text("    + " + add.quantity + " x " + add.nameSnapshot);
  }
  doc.moveDown();
  if (kind === "packing")
    doc.text("Serial numbers: " + booking.assignedUnits.map((u) => u.serial).join(", "));
  if (kind === "agreement") {
    doc.text(booking.signedTerms || "No signed terms on file").moveDown();
    if (booking.signedAt)
      doc.text("Signed by " + booking.signedName + " on " + booking.signedAt.toISOString());
  }
  if (kind === "invoice" || kind === "receipt") {
    doc
      .text("Issued " + booking.createdAt.toISOString().slice(0, 10))
      .text("Subtotal " + money(booking.subtotalMinor))
      .text("Delivery " + money(booking.deliveryFeeMinor))
      .text("Tax " + money(booking.taxMinor))
      .text("Deposit " + money(booking.depositMinor))
      .text("Discount " + money(booking.discountMinor))
      .text("Total " + money(booking.totalMinor))
      .moveDown();
    for (const entry of booking.billingEvents.filter((e) => !["invoice", "cost"].includes(e.kind)))
      doc.text(
        [
          entry.createdAt.toISOString().slice(0, 10),
          entry.kind === "credit" ? "Credit note" : entry.kind,
          entry.reference,
          money(entry.amountMinor),
        ].join("    "),
      );
    doc
      .moveDown()
      .fontSize(14)
      .text("Balance due " + money(booking.remainingMinor));
  }
  doc.end();
  return { base64: await pdf };
}
