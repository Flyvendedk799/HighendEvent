/** Installing credentials alone must never start taking payments. */
export function stripeKey() {
  const key = process.env.STRIPE_SECRET_KEY;
  return process.env.ALARENT_STRIPE_ENABLED === "true" && key && !key.startsWith("sk_test_xxx")
    ? key
    : undefined;
}
