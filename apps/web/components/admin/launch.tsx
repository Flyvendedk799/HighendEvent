"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Banner, Button, Card, Select, Textarea } from "@rentora/ui";
import { industries } from "@/lib/design";
import { launchAction, previewShop } from "@/lib/actions/launch";

export function Launch({
  visibility,
  ready,
  industry,
  agreement,
  timezone,
  localeDefault,
}: {
  visibility: string;
  ready: boolean;
  industry: keyof typeof industries;
  agreement: string;
  timezone: string;
  localeDefault: string;
}) {
  const [step, setStep] = useState(0);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  const [choice, choose] = useState(industry);
  const [terms, write] = useState(agreement);
  const [zone, setZone] = useState(timezone);
  const [locale, setLocale] = useState(localeDefault);
  function save(input: Parameters<typeof launchAction>[0], next = step) {
    start(async () => {
      const result = await launchAction(input);
      setMessage(result.error ?? "Changes saved");
      if (result.ok) setStep(next);
    });
  }
  return (
    <Card className="mb-6 space-y-5">
      <div className="flex flex-wrap justify-between gap-3">
        <strong>Store setup · {visibility.toLowerCase()}</strong>
        <form action={previewShop}>
          <Button type="submit" size="sm" variant="secondary">
            Preview & test a booking
          </Button>
        </form>
      </div>
      <div className="flex flex-wrap gap-2">
        {["Business", "Inventory", "Terms", "Publish"].map((label, i) => (
          <button
            key={label}
            onClick={() => {
              setStep(i);
              setMessage("");
            }}
            aria-pressed={i === step}
            className={
              i === step
                ? "border-b border-signal px-2 py-2 text-sm text-signal"
                : "px-2 py-2 text-sm text-paper-mute"
            }
          >
            {i + 1}. {label}
          </button>
        ))}
      </div>
      {step === 0 && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Select
              label="Industry"
              value={choice}
              onChange={(e) => choose(e.target.value as typeof choice)}
              options={Object.keys(industries).map((value) => ({ value, label: value }))}
            />
            <Select
              label="Time zone"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              options={["UTC", ...Intl.supportedValuesOf("timeZone")].map((value) => ({
                value,
                label: value,
              }))}
            />
            <Select
              label="Language"
              value={locale}
              onChange={(e) => setLocale(e.target.value)}
              options={[
                { value: "en", label: "English" },
                { value: "da", label: "Dansk" },
              ]}
            />
          </div>
          <p className="text-sm text-paper-mute">
            Adds {industries[choice]?.slice(1).join(", ")} and replaces your homepage draft. Your
            published design stays unchanged.
          </p>
          <Button
            disabled={pending}
            onClick={() => save({ industry: choice, timezone: zone, localeDefault: locale }, 1)}
          >
            Apply starter template
          </Button>
        </>
      )}
      {step === 1 && (
        <div className="flex flex-wrap gap-4 text-signal">
          <Link href="/admin/products/new">Add product →</Link>
          <Link href="/admin/products#import">Import CSV →</Link>
          <Link href="/admin/locations">Pickup address →</Link>
          <Link href="/admin/delivery">Delivery rules →</Link>
        </div>
      )}
      {step === 2 && (
        <>
          <Textarea
            rows={6}
            label="Rental agreement"
            value={terms}
            onChange={(e) => write(e.target.value)}
            hint="When filled in, customers must sign these terms at checkout."
          />
          <Button disabled={pending} onClick={() => save({ agreement: terms }, 3)}>
            Save terms
          </Button>
        </>
      )}
      {step === 3 && (
        <>
          <p className="text-sm">
            Review and publish your homepage draft in the{" "}
            <Link className="underline" href="/admin/builder">
              store builder
            </Link>
            . Test bookings do not reserve inventory or collect payment.
          </p>
          <div className="flex flex-wrap gap-3">
            {["LIVE", "MAINTENANCE", "DRAFT"].map((v, i) => (
              <Button
                key={v}
                disabled={pending || v === visibility || (v === "LIVE" && !ready)}
                variant={i === 0 ? "primary" : "secondary"}
                onClick={() => save({ visibility: v })}
              >
                {["Publish store", "Maintenance mode", "Unpublish"][i]}
              </Button>
            ))}
          </div>
        </>
      )}
      {message && <Banner>{message}</Banner>}
    </Card>
  );
}
