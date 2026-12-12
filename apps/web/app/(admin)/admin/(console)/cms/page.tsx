import { adminStorefront } from "@/lib/admin-storefront";
import { Page, PageHeader } from "@rentora/ui";
import { CmsEditor } from "@/components/admin/cms-editor";
import { getCmsPages } from "@/lib/actions/cms";

export const metadata = { title: "Pages" };
export const dynamic = "force-dynamic";

export default async function AdminCmsPage() {
  const [pages, store] = await Promise.all([getCmsPages(), adminStorefront()]);

  return (
    <Page>
      <PageHeader
        title="Pages"
        description="About, FAQ, terms — anything customers ask before they book."
      />
      <CmsEditor
        origin={
          store.bootstrap?.store.visibility === "LIVE" ? store.origin : "/admin/preview?path="
        }
        pages={pages}
      />
    </Page>
  );
}
