import { designStyle } from "@/components/shop-sections";
import { ToastProvider } from "@rentora/ui";
import type { Metadata } from "next";
import { StorefrontHeader } from "@/components/storefront-header";
import { StorefrontFooter } from "@/components/storefront-footer";

import { ThemeTokens } from "@/components/theme-tokens";
import { StoreNotFound } from "@/components/store-not-found";
import { getBootstrap } from "@/lib/tenant";
import { getSession } from "@/lib/session";
import { getAvailableLocales, getLocale, getT } from "@/lib/locale";

export async function generateMetadata(): Promise<Metadata> {
  const bootstrap = await getBootstrap();
  if (!bootstrap) return { title: "Store not found" };

  const { store } = bootstrap;
  return {
    title: {
      default: store.seoTitle ?? store.name,
      template: `%s · ${store.name}`,
    },
    description: store.seoDescription ?? store.tagline ?? undefined,
    icons: store.faviconUrl ? { icon: store.faviconUrl } : undefined,
    openGraph: {
      siteName: store.name,
      images: [store.design?.sections.find((s) => s.image)?.image || store.logoUrl].filter(
        (v): v is string => Boolean(v),
      ),
      title: store.seoTitle ?? store.name,
      description: store.seoDescription ?? store.tagline ?? undefined,
    },
  };
}

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const bootstrap = await getBootstrap();

  // A host that resolves to no live tenant must say so rather than render half a shop.
  if (!bootstrap) {
    return <StoreNotFound />;
  }

  const [session, locale, locales, t] = await Promise.all([
    getSession(),
    getLocale(),
    getAvailableLocales(),
    getT(),
  ]);

  return (
    <ToastProvider>
      {bootstrap.store.preview && (
        <div className="bg-signal p-3 text-center text-signal-ink">
          Store preview · Bookings are tests.{" "}
          <a className="underline" href="/preview">
            End preview
          </a>
        </div>
      )}
      <ThemeTokens brandColors={bootstrap.store.brandColors} tokens={bootstrap.theme.tokens} />
      <div
        style={bootstrap.store.design ? designStyle(bootstrap.store.design) : undefined}
        className="alarent-store flex min-h-screen flex-col"
      >
        <StorefrontHeader
          storeName={bootstrap.store.name}
          logoUrl={bootstrap.store.logoUrl}
          categories={bootstrap.categories}
          pages={
            bootstrap.store.design?.links.length
              ? bootstrap.store.design.links.flatMap((slug) =>
                  bootstrap.pages.filter((p) => p.slug === slug),
                )
              : bootstrap.pages
          }
          isLoggedIn={session?.role === "customer"}
          locale={locale}
          locales={locales}
          t={t}
        />
        <div className="mx-auto w-full max-w-measure flex-1 px-5 py-8 md:px-gutter md:py-10">
          {children}
        </div>
        <StorefrontFooter
          storeName={bootstrap.store.name}
          tagline={bootstrap.store.tagline}
          supportEmail={bootstrap.store.supportEmail}
          supportPhone={bootstrap.store.supportPhone}
          pages={bootstrap.pages}
          t={t}
        />
      </div>
    </ToastProvider>
  );
}
