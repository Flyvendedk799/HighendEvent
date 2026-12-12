"use client";
import { useState, useEffect } from "react";
import { quoteAction } from "@/lib/actions/desk";
import { money } from "@/lib/journal";
import { Button, Card, Input } from "@rentora/ui";
export default function Quote() {
  const [state, set] = useState<Awaited<ReturnType<typeof quoteAction>>>();
  useEffect(() => {
    void quoteAction(location.hash.slice(1)).then(set);
  }, []);
  return (
    <main className="mx-auto max-w-xl p-6">
      <Card className="space-y-5">
        <h1 className="text-3xl">Your rental quote</h1>
        {!state ? (
          "Checking reservation…"
        ) : "quote" in state && state.quote ? (
          <>
            <p>
              {state.quote.startDate.slice(0, 10)} – {state.quote.endDate.slice(0, 10)}
            </p>
            {state.quote.items.map((i, n) => (
              <p key={n}>
                {i.quantity} × {i.nameSnapshot}
              </p>
            ))}
            <strong>
              Due directly to the merchant ·{" "}
              {money(state.quote.remainingMinor, state.quote.currency)}
            </strong>
            <p className="whitespace-pre-wrap">{state.quote.terms}</p>
            <form
              action={async (form) =>
                set(await quoteAction(location.hash.slice(1), String(form.get("name"))))
              }
            >
              <Input required label="Sign with your full name" name="name" maxLength={120} />
              <Button type="submit">Accept quote and terms</Button>
            </form>
          </>
        ) : "accepted" in state && state.accepted ? (
          "Accepted. Contact the merchant to arrange payment."
        ) : (
          "This link is no longer available. Ask the merchant for a new quote."
        )}
      </Card>
    </main>
  );
}
