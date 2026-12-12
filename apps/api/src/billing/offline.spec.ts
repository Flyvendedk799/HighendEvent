import { stripeKey } from "./provider";
import { WebhooksService } from "../webhooks/webhooks.service";

describe("offline billing", () => {
  const saved = process.env;
  beforeEach(() => {
    process.env = { ...saved, STRIPE_SECRET_KEY: "sk_test_dummy" };
    delete process.env.ALARENT_STRIPE_ENABLED;
    delete process.env.STRIPE_WEBHOOK_SECRET;
  });
  afterEach(() => {
    process.env = saved;
  });

  it("does not enable Stripe when credentials are installed", () => {
    expect(stripeKey()).toBeUndefined();
    process.env.ALARENT_STRIPE_ENABLED = "false";
    expect(stripeKey()).toBeUndefined();
  });

  it("applies subscription events only to a matching customer and subscription, once", async () => {
    const update = jest.fn();
    const seen = new Set<string>();
    const tx = {
      tenant: {
        findFirst: ({ where }: { where: Record<string, string> }) =>
          where.stripeCustomerId === "customer" && where.stripeSubscriptionId === "subscription"
            ? { id: "store" }
            : null,
        update,
      },
      processedWebhook: {
        findUnique: () => null,
        createMany: ({ data }: { data: { eventId: string }[] }) => {
          const id = data[0]!.eventId;
          if (seen.has(id)) return { count: 0 };
          seen.add(id);
          return { count: 1 };
        },
      },
    };
    const db = { ...tx, $transaction: (run: (client: typeof tx) => unknown) => run(tx) };
    const service = new WebhooksService(db as never, {} as never);
    const deliver = (id: string, type: string, customer = "customer") =>
      service.handleStripeWebhook(JSON.stringify({
        id, type, data: { object: { customer, subscription: "subscription" } },
      }));
    await deliver("invalid", "invoice.payment_failed", "other");
    expect(update).not.toHaveBeenCalled();
    await deliver("failure", "invoice.payment_failed");
    await deliver("failure", "invoice.payment_failed");
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith({ where: { id: "store" }, data: { billingState: "past_due" } });
    await deliver("recovered", "invoice.paid");
    expect(update).toHaveBeenLastCalledWith({ where: { id: "store" }, data: { billingState: "active" } });
  });
});
