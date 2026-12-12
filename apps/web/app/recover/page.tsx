import { AuthCard } from "@/components/auth-card";
import { getTenantSlug } from "@/lib/tenant";
import { Recovery } from "./recovery";
export default async function Recover({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; role?: string }>;
}) {
  const { token, role } = await searchParams;
  return (
    <AuthCard
      eyebrow="alarent"
      title="Reset password"
      description={token ? "Choose a new password." : "Use the email address on your account."}
    >
      <Recovery
        token={token}
        role={role === "customer" ? "customer" : "staff"}
        slug={await getTenantSlug()}
      />
    </AuthCard>
  );
}
