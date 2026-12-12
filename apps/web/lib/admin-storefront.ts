import "server-only";
import { cache } from "react";
import { isApiError } from "./api";
import { storefrontOrigin, tenantSubdomain } from "./platform";
import { serverGet } from "./server-api";
import { requireStaff } from "./session";
import type { StorefrontBootstrap } from "./types";

/** Share one bootstrap per admin render, including on the platform host. */
export const adminStorefront = cache(async () => {
  const bootstrap = await serverGet<StorefrontBootstrap>("/storefront/bootstrap", {
    cache: "no-store",
  }).catch((error) => {
    if (isApiError(error)) return null;
    throw error;
  });
  const slug = bootstrap?.tenant.slug ?? (await requireStaff()).tenantSlug;
  const hostname = bootstrap?.tenant.primaryDomain ?? (slug && tenantSubdomain(slug));
  return { bootstrap, origin: hostname ? storefrontOrigin(hostname) : "" };
});
