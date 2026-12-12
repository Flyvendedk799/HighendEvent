"use server";
import { revalidatePath } from "next/cache";
import { serverPost } from "../server-api";
import { type ActionState, moneyMinor, str, toActionState } from "./action-state";
export async function saveDesk(_: ActionState, form: FormData): Promise<ActionState> {
  const id = encodeURIComponent(str(form, "id"));
  try {
    switch (str(form, "operation")) {
      case "register":
        await serverPost("/desk/assets", {
          productId: str(form, "productId"),
          serial: str(form, "serial"),
        });
        break;
      case "assign":
        await serverPost("/desk/assets/" + id, { bookingId: str(form, "bookingId") || undefined });
        break;
      case "maintenance":
        await serverPost("/catalog/products/" + id + "/blackouts", {
          startDate: str(form, "start"),
          endDate: str(form, "end"),
          reason: str(form, "reason"),
          unitId: str(form, "unitId"),
        });
        break;
      case "entry":
        await serverPost("/desk/documents/" + id, {
          amountMinor: moneyMinor(form, "amount"),
          kind: str(form, "kind"),
          reference: str(form, "reference"),
        });
        break;
      default:
        return { error: "Unknown operation" };
    }
    revalidatePath("/admin", "layout");
    return { ok: true };
  } catch (e) {
    return toActionState(e);
  }
}

export async function issueQuote(id: string) {
  try {
    const { origin } = await adminStorefront();
    const { token } = await serverPost<{ token: string }>(
      "/quotes/" + encodeURIComponent(id) + "/issue",
      {},
    );
    return { link: origin + "/quote#" + token };
  } catch (e) {
    return toActionState(e);
  }
}
import { adminStorefront } from "../admin-storefront";
export async function quoteAction(token: string, name?: string) {
  try {
    if (name !== undefined) {
      await serverPost("/quotes/accept", { token, name }, { anonymous: true });
      return { accepted: true };
    }
    return {
      quote: await serverPost<{
        terms: string;
        remainingMinor: number;
        currency: string;
        startDate: string;
        endDate: string;
        items: { quantity: number; nameSnapshot: string }[];
      }>("/quotes/review", { token }, { anonymous: true }),
    };
  } catch (e) {
    return toActionState(e);
  }
}
