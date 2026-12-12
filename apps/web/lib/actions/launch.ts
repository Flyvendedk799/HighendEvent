"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { adminStorefront } from "../admin-storefront";
import { industries, template, type Design } from "../design";
import { serverGet, serverPatch, serverPost } from "../server-api";
import { slugify, toActionState, type ActionState } from "./action-state";
import type { Category } from "../types";

export async function previewShop() {
  const { origin } = await adminStorefront();
  const { token } = await serverGet<{ token: string }>("/store/preview", { cache: "no-store" });
  redirect(origin + "/preview?ticket=" + encodeURIComponent(token));
}
export async function launchAction(input: {
  visibility?: string;
  industry?: keyof typeof industries;
  agreement?: string;
  timezone?: string;
  localeDefault?: string;
}): Promise<ActionState> {
  try {
    const { industry, visibility, agreement, timezone, localeDefault } = input;
    if (industry && Object.hasOwn(industries, industry)) {
      const categories = await serverGet<Category[]>("/catalog/categories?includeInactive=true");
      for (const name of industries[industry].slice(1)) {
        const slug = slugify(name);
        if (!categories.some((c) => c.slug === slug))
          await serverPost("/catalog/categories", { name, slug, isActive: true });
      }
      await serverPatch("/store/design", { design: template(industry), publish: false });
    }
    await serverPatch("/store", { industry, visibility, agreement, timezone, localeDefault });
    revalidatePath("/admin", "layout");
    revalidateTag("storefront-bootstrap");
    return { ok: true };
  } catch (e) {
    return toActionState(e);
  }
}
export async function saveDesign(design: Design, publish: boolean): Promise<ActionState> {
  try {
    await serverPatch("/store/design", { design, publish });
    revalidatePath("/admin/builder");
    revalidateTag("storefront-bootstrap");
    return { ok: true };
  } catch (e) {
    return toActionState(e);
  }
}
