import { Bundle } from "./storefront/bundle";
import type { CSSProperties } from "react";
import { themes, type Design } from "@/lib/design";
import type { Product, Category } from "@/lib/types";

export function designStyle(design: Design): CSSProperties {
  const theme = themes[design.theme];
  return {
    fontFamily: design.font,
    backgroundColor: theme.background,
    color: theme.ink,
    "--ink": theme.background,
    "--paper": theme.ink,
    "--signal": design.accent,
    "--signal-ink": theme.background,
    "--paper-dim": theme.ink,
    "--paper-mute": theme.ink,
    "--paper-faint": theme.ink,
    "--ink-raised": theme.background,
    "--ink-sunk": theme.background,
    "--ink-hover": theme.background,
    "--line": theme.ink + "40",
    "--line-soft": theme.ink + "28",
    "--line-strong": theme.ink + "70",
  } as CSSProperties;
}
export function ShopSections({
  design,
  products,
  categories,
  currency,
}: {
  design: Design;
  products: Product[];
  categories: Pick<Category, "name" | "slug">[];
  currency: string;
}) {
  const theme = themes[design.theme];
  return (
    <div style={designStyle(design)} className="@container">
      {design.sections.map((s, i) => (
        <section
          key={i}
          style={{ borderBottom: "1px solid " + theme.ink + "30", padding: "clamp(20px,5%,68px)" }}
        >
          {s.image && <img className="mb-6 max-h-96 w-full object-cover" alt="" src={s.image} />}
          {s.kind === "faq" ? (
            <details>
              <summary className="cursor-pointer text-xl">{s.title}</summary>
              <p className="mt-4 whitespace-pre-wrap">{s.body}</p>
            </details>
          ) : (
            <>
              {s.kind === "hero" ? (
                <h1
                  style={{ fontSize: "clamp(32px,6vw,80px)" }}
                  className="max-w-[18ch] break-words font-semibold leading-none tracking-tight"
                >
                  {s.title}
                </h1>
              ) : (
                <h2 className="text-2xl font-semibold">{s.title}</h2>
              )}
              {s.body && (
                <p className="mt-4 max-w-prose whitespace-pre-wrap leading-relaxed">{s.body}</p>
              )}
              {s.kind === "hero" && (
                <a
                  className="mt-6 inline-block px-5 py-3 font-semibold"
                  style={{ background: design.accent, color: theme.background }}
                  href="/catalog"
                >
                  Browse rentals →
                </a>
              )}
              {s.kind === "categories" && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <a
                      className="border border-current px-4 py-2"
                      key={c.slug}
                      href={"/catalog?category=" + encodeURIComponent(c.slug)}
                    >
                      {c.name}
                    </a>
                  ))}
                </div>
              )}
              {s.kind === "bundle" && (
                <Bundle
                  items={(s.productIds ?? []).map((id) => ({
                    id,
                    name: products.find((p) => p.id === id)?.name,
                  }))}
                />
              )}
              {s.kind === "products" && (
                <div
                  className="mt-6 grid gap-5"
                  style={{ gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,210px),1fr))" }}
                >
                  {products.slice(0, 6).map((p) => (
                    <a key={p.id} href={"/product/" + p.slug}>
                      {(p.heroImageUrl || p.images?.[0]?.url) && (
                        <img
                          alt=""
                          className="mb-3 aspect-[4/3] w-full object-cover"
                          src={p.heroImageUrl || p.images?.[0]?.url}
                        />
                      )}
                      <strong>{p.name}</strong>
                      <p>
                        {new Intl.NumberFormat("en", { style: "currency", currency }).format(
                          p.dailyPriceMinor / 100,
                        )}{" "}
                        / day
                      </p>
                    </a>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      ))}
    </div>
  );
}
