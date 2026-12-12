"use client";
import { useState } from "react";
import { issueQuote } from "@/lib/actions/desk";
export function QuoteLink({ id }: { id: string }) {
  const [value, set] = useState("");
  return (
    <div className="print:hidden">
      <button
        className="underline"
        onClick={async () => {
          const result = await issueQuote(id);
          set("link" in result ? result.link : result.error || "Unavailable");
        }}
      >
        Create private quote link
      </button>
      {value && (
        <>
          <p>
            Share only with the renter. Links expire in seven days. The reservation holds stock
            until cancelled.
          </p>
          <input
            aria-label="Quote link"
            className="w-full bg-transparent"
            onFocus={(e) => e.target.select()}
            readOnly
            value={value}
          />
        </>
      )}
    </div>
  );
}
