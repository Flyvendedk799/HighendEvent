export type Entry = {
  id: string;
  kind: "damage" | "damage_reversal" | "payment" | "cost" | "invoice" | "credit" | "refund";
  createdAt: string;
  reference: string;
  amountMinor: number;
  currency: string;
  bookingId: string;
  booking?: { bookingNo: string };
};
export function money(value: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(value / 100);
}
