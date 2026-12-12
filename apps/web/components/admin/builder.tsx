"use client";
import { useState, useTransition } from "react";
import { Button, Input, Select, Textarea, Card } from "@rentora/ui";
import { saveDesign, previewShop } from "@/lib/actions/launch";
import { themes, template, type Design, type Section } from "@/lib/design";
import type { Product, StorefrontBootstrap } from "@/lib/types";
import { ShopSections } from "../shop-sections";

export function Builder({
  initial,
  bootstrap,
  products,
  media,
}: {
  media: { id: string; url: string; alt: string | null }[];
  initial: Design | null;
  bootstrap: StorefrontBootstrap;
  products: Product[];
}) {
  const [design, set] = useState(initial ?? template("general"));
  const [mobile, resize] = useState(false);
  const [pending, start] = useTransition();
  const [status, tell] = useState("");
  function patch(part: Partial<Design>) {
    set({ ...design, ...part });
    tell("Unsaved changes");
  }
  function section(i: number, fields: Partial<Section>) {
    patch({ sections: design.sections.map((s, j) => (i === j ? { ...s, ...fields } : s)) });
  }
  function move(from: number, to: number) {
    const sections = [...design.sections];
    if (!Number.isInteger(from) || !sections[from] || !sections[to]) return;
    sections.splice(to, 0, sections.splice(from, 1)[0]!);
    patch({ sections });
  }
  function save(publish: boolean, preview = false) {
    start(async () => {
      const result = await saveDesign(design, publish);
      tell(result.error ?? (publish ? "Design published" : "Draft saved"));
      if (preview && result.ok) await previewShop();
    });
  }
  const theme = themes[design.theme];
  return (
    <div className="grid gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
      <fieldset className="min-w-0 space-y-4" disabled={pending}>
        <Card className="space-y-4">
          <h2>Theme presets</h2>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(themes).map(([key, t]) => (
              <button
                key={key}
                style={{
                  color: t.ink,
                  background: t.background,
                  fontFamily: t.font,
                  borderBottom: "4px solid " + t.accent,
                }}
                className="py-4 text-sm"
                onClick={() =>
                  patch({ theme: key as Design["theme"], font: t.font, accent: t.accent })
                }
              >
                {t.name}
              </button>
            ))}
          </div>
          <Select
            label="Typeface"
            value={design.font}
            options={["Arial", "Georgia", "Verdana", "Helvetica", "Tahoma", "Courier New"].map(
              (value) => ({ value, label: value }),
            )}
            onChange={(e) => patch({ font: e.target.value })}
          />
          <Input
            type="color"
            label="Accent"
            value={design.accent}
            onChange={(e) => patch({ accent: e.target.value })}
          />
          <p className="text-xs text-paper-mute">
            Navigation · select published pages in order. Leave empty for default links.
          </p>
          {bootstrap.pages.map((p) => (
            <label key={p.slug} className="block text-sm">
              <input
                type="checkbox"
                checked={design.links.includes(p.slug)}
                onChange={(e) =>
                  patch({
                    links: e.target.checked
                      ? [...design.links, p.slug]
                      : design.links.filter((x) => x !== p.slug),
                  })
                }
              />{" "}
              {p.title}
            </label>
          ))}
        </Card>
        {design.sections.map((s, i) => (
          <details
            key={i}
            className="border border-line bg-ink-raised p-4"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              move(Number(e.dataTransfer.getData("text/plain")), i);
            }}
          >
            <summary
              className="cursor-grab truncate text-sm"
              draggable
              onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i))}
            >
              ⠿ {i + 1} · {s.title || s.kind}
            </summary>
            <div className="mt-4 space-y-3">
              {s.kind === "bundle" && (
                <fieldset>
                  <legend>Select 2–20 rentals · one of each at regular rates</legend>
                  {products.map((p) => (
                    <label key={p.id} className="block">
                      <input
                        type="checkbox"
                        checked={s.productIds?.includes(p.id) ?? false}
                        onChange={(e) =>
                          section(i, {
                            productIds: e.target.checked
                              ? [...(s.productIds ?? []), p.id]
                              : s.productIds?.filter((id) => id !== p.id),
                          })
                        }
                      />{" "}
                      {p.name}
                    </label>
                  ))}
                </fieldset>
              )}
              <Input
                label="Heading"
                value={s.title}
                onChange={(e) => section(i, { title: e.target.value })}
              />
              <Textarea
                label="Text"
                value={s.body}
                onChange={(e) => section(i, { body: e.target.value })}
              />
              {media.length > 0 && (
                <div className="grid grid-cols-4 gap-2">
                  {media
                    .filter((m) => m.url.startsWith("https://"))
                    .map((m) => (
                      <button key={m.id} onClick={() => section(i, { image: m.url })}>
                        <img
                          alt={m.alt || "Use library image"}
                          loading="lazy"
                          src={m.url}
                          className="aspect-square object-cover"
                        />
                      </button>
                    ))}
                </div>
              )}
              <Input
                label="Image URL (HTTPS)"
                value={s.image ?? ""}
                onChange={(e) => section(i, { image: e.target.value || undefined })}
              />
              <div className="flex justify-between text-sm text-signal">
                <button onClick={() => move(i, i - 1)}>Up</button>
                <button onClick={() => move(i, i + 1)}>Down</button>
                <button onClick={() => patch({ sections: [...design.sections, { ...s }] })}>
                  Duplicate
                </button>
                <button
                  disabled={design.sections.length === 1}
                  onClick={() => patch({ sections: design.sections.filter((_, j) => i !== j) })}
                >
                  Remove
                </button>
              </div>
            </div>
          </details>
        ))}
        <div className="flex flex-wrap gap-2">
          {(["hero", "text", "products", "categories", "faq", "bundle"] as const).map((kind) => (
            <Button
              size="sm"
              variant="secondary"
              disabled={design.sections.length >= 20}
              key={kind}
              onClick={() =>
                patch({ sections: [...design.sections, { kind, title: kind, body: "" }] })
              }
            >
              + {kind}
            </Button>
          ))}
        </div>
      </fieldset>
      <div className="min-w-0 self-start xl:sticky xl:top-16">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => resize(!mobile)}>
            {mobile ? "Desktop" : "Mobile"}
          </Button>
          <Button size="sm" disabled={pending} variant="secondary" onClick={() => save(false)}>
            Save draft
          </Button>
          <Button
            size="sm"
            disabled={pending}
            variant="secondary"
            onClick={() => save(false, true)}
          >
            Test shop
          </Button>
          <Button size="sm" disabled={pending} onClick={() => save(true)}>
            Publish design
          </Button>
        </div>
        <p role="status" className="mb-3 text-sm text-paper-mute">
          {status}
        </p>
        <div
          inert
          className="mx-auto max-h-[72vh] overflow-auto border border-line"
          style={{ maxWidth: mobile ? 390 : "100%", background: theme.background }}
        >
          <ShopSections
            design={design}
            products={products}
            categories={bootstrap.categories}
            currency={bootstrap.store.currency}
          />
        </div>
      </div>
    </div>
  );
}
