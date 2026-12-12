"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addPackage } from "@/lib/actions/cart";
export function Bundle({ items }: { items: { id: string; name?: string }[] }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const router = useRouter();
  if (items.length < 2 || items.some((i) => !i.name)) return <p>Package currently unavailable</p>;
  return (
    <form
      className="mt-4 space-y-3"
      action={(form) =>
        start(async () => {
          const result = await addPackage(
            items.map((i) => i.id),
            String(form.get("start")),
            String(form.get("end")),
          );
          if (result.ok) router.push("/cart");
          else setError(result.error ?? "Check availability");
        })
      }
    >
      <p>{items.map((i) => i.name).join(" + ")} · one of each at regular rates</p>
      <div className="flex flex-wrap gap-4">
        {["start", "end"].map((d) => (
          <label key={d} className="capitalize">
            {d}{" "}
            <input
              className="border border-current bg-transparent p-2"
              required
              name={d}
              type="date"
            />
          </label>
        ))}
      </div>
      <button className="border border-current px-4 py-2" disabled={pending}>
        Add package to cart
      </button>
      <p role="alert">{error}</p>
    </form>
  );
}
