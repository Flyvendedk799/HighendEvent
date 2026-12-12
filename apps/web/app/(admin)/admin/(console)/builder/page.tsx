import { Page, PageHeader } from "@rentora/ui";
import { Builder } from "@/components/admin/builder";
import { serverGet } from "@/lib/server-api";
import type { Design } from "@/lib/design";
import type { Product, StorefrontBootstrap } from "@/lib/types";
export default async function BuilderPage() {
  const [store, bootstrap, products, media] = await Promise.all([
    serverGet<{ designDraft: Design | null; design: Design | null }>("/store"),
    serverGet<StorefrontBootstrap>("/storefront/bootstrap"),
    serverGet<Product[]>("/catalog/products"),
    serverGet<{ id: string; url: string; alt: string | null }[]>("/media"),
  ]);
  return (
    <Page>
      <PageHeader
        title="Store builder"
        description="Edit a private draft, preview it on your shop and publish when ready."
      />
      <Builder
        media={media}
        initial={store.designDraft ?? store.design}
        bootstrap={bootstrap}
        products={products}
      />
    </Page>
  );
}
