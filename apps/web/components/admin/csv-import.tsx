"use client";
import { useActionState } from "react";
import { Button } from "@rentora/ui";
import { importCsv } from "@/lib/actions/catalog";
export function CsvImport() {
  const [state, action, pending] = useActionState(importCsv, {});
  return (
    <details id="import" className="mb-5 border border-line p-4 text-sm">
      <summary className="cursor-pointer">Import products from CSV</summary>
      <p className="my-4">
        Use active category names or slugs and daily prices in store currency. All rows publish
        together. Existing products stay unchanged.
      </p>
      <a
        className="text-signal"
        download="alarent-products.csv"
        href={
          "data:text/csv;charset=utf-8," +
          encodeURIComponent(
            "name,category,dailyRate,stock,description\nTripod,rentals,125.00,2,Studio tripod\n",
          )
        }
      >
        Download template ↓
      </a>
      <form action={action} className="mt-4 flex flex-wrap items-center gap-3">
        <input type="file" name="file" accept=".csv" required />
        <Button type="submit" loading={pending}>Import & publish</Button>
      </form>
      <p role="status">{state.error ?? (state.ok ? state.id + " products imported." : "")}</p>
    </details>
  );
}
