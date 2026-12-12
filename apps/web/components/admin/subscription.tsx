import { requireStaff } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { Button, Card, CardHeader } from "@rentora/ui";
import { serverGet, serverPost, serverDelete } from "@/lib/server-api";

export async function Subscription() {
  const manage = ["MANAGER", "OWNER"].includes((await requireStaff()).staffRole ?? "");
  const [plans, current] = await Promise.all([
    serverGet<
      {
        name: string;
        tier: string;
        priceMinor: number;
        currency: string;
        applicationFeeBps: number;
      }[]
    >("/billing/plans"),
    serverGet<{
      state: string;
      applicationFeeBps: number;
      plan: string;
      requestedPlan?: string;
      trialEndsAt?: string;
    }>("/billing/subscription", { cache: "no-store" }),
  ]);
  async function choose(form: FormData) {
    "use server";
    const plan = form.get("plan");
    if (plan === "withdraw") await serverDelete("/billing/subscription");
    else await serverPost("/billing/subscription", { plan });
    revalidatePath("/admin/settings");
  }
  return (
    <Card className="mt-5">
      <CardHeader
        title="Subscription"
        description="Offline billing · No card will be charged. Plan changes require operator approval."
      />
      <p className="mb-4 text-sm">
        Status · {current.state}
        {current.state === "trial" && current.trialEndsAt
          ? " until " + current.trialEndsAt.slice(0, 10)
          : ""}
      </p>
      <p className="mb-4 text-sm">Current commission · {current.applicationFeeBps / 100}%</p>
      {current.state === "past_due" && (
        <p role="alert">
          Your subscription payment is overdue. Arrange payment with your account manager and
          provide the transfer reference for reconciliation.
        </p>
      )}
      <form action={choose} className="grid gap-3 sm:grid-cols-3">
        {plans.map((plan) => (
          <div key={plan.tier} className="space-y-3 border border-line p-4">
            <strong>{plan.name}</strong>
            <p>
              {plan.currency} {plan.priceMinor / 100} / month
            </p>
            <p className="text-sm">{plan.applicationFeeBps / 100}% commission</p>
            <Button
              type="submit"
              size="sm"
              name="plan"
              value={plan.tier}
              disabled={!manage || current.plan === plan.tier || !!current.requestedPlan}
            >
              {current.plan === plan.tier ? "Current plan" : "Request " + plan.name}
            </Button>
          </div>
        ))}
      </form>
      {manage && current.requestedPlan && (
        <form action={choose} className="mt-5 flex items-center gap-4">
          Pending · {current.requestedPlan}
          <Button type="submit" variant="secondary" name="plan" value="withdraw">
            Withdraw request
          </Button>
        </form>
      )}
    </Card>
  );
}
