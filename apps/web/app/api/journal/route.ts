import { serverGet } from "@/lib/server-api";
import type { Entry } from "@/lib/journal";

function cell(s: string) {
  return '"' + (/^\s*[=+@-]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
}
function download(lines: string[], name: string, latin = false) {
  const csv = lines.join("\r\n");
  const data = latin
    ? new Uint8Array(Buffer.from(csv.replace(/[^\x20-\xff\r\n]/g, "?"), "latin1"))
    : csv;
  return new Response(data, {
    headers: {
      "Content-Type": "text/csv;charset=" + (latin ? "iso-8859-1" : "utf-8"),
      "Cache-Control": "no-store",
      "Content-Disposition": "attachment; filename=alarent-" + name + ".csv",
    },
  });
}
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const entries = await serverGet<Entry[]>("/desk/journal", { cache: "no-store" });
  const format = query.get("format");
  if (format === "dinero" || format === "economic") {
    const [bank, receivable, sales, expense, first] = [
      "bank",
      "receivable",
      "sales",
      "expense",
      "first",
    ].map((k) => query.get(k) ?? "") as [string, string, string, string, string];
    const start = query.get("from") || "",
      end = query.get("to") || "";
    if (
      ![bank, receivable, sales, expense, first].every((v) => /^[1-9]\d{0,8}$/.test(v)) ||
      ![start, end].every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)) ||
      start > end
    )
      return new Response("Check dates, account numbers and voucher sequence", { status: 400 });
    const rows = entries
      .filter(
        (e) =>
          e.currency === "DKK" &&
          e.createdAt.slice(0, 10) >= start &&
          e.createdAt.slice(0, 10) <= end,
      )
      .reverse();
    if (!rows.length || Number(first) + rows.length - 1 > 999999999)
      return new Response("No DKK transactions or invalid voucher sequence", { status: 400 });
    const mappings = {
      damage: [receivable, sales, 1],
      damage_reversal: [receivable, sales, -1],
      invoice: [receivable, sales, 1],
      credit: [receivable, sales, -1],
      payment: [bank, receivable, 1],
      refund: [bank, receivable, -1],
      cost: [expense, bank, 1],
    } as const;
    const lines = rows.map((entry, i) => {
      const [account, offset, sign] = mappings[entry.kind];
      const date = entry.createdAt.slice(0, 10).split("-").reverse().join("-");
      const amount = ((sign * entry.amountMinor) / 100).toFixed(2).replace(".", ",");
      const label = [entry.kind, entry.booking?.bookingNo, entry.reference]
        .join(" ")
        .replace(/[;\r\n"]/g, " ")
        .slice(0, 100);
      const row = [Number(first) + i, date, label, account, amount, offset].join(";");
      return format === "economic" ? "Finansbilag;" + row : row;
    });
    return download(
      [
        format === "economic"
          ? "Type;Bilagsnr.;Dato;Tekst;Kontonr.;Beløb (DKK);Modkontonr."
          : "Bilag nr.;Dato;Tekst;Konto;Beløb;Modkonto",
        ...lines,
      ],
      format,
      true,
    );
  }
  const lines = entries.map((e) =>
    [
      e.createdAt,
      e.booking?.bookingNo || "",
      e.reference,
      e.kind,
      e.currency,
      (e.amountMinor / 100).toFixed(2),
    ]
      .map(cell)
      .join(","),
  );
  return download(["date,booking,reference,type,currency,amount", ...lines], "journal");
}
