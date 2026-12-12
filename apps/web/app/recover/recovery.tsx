"use client";
import { useActionState } from "react";
import { Input, Button } from "@rentora/ui";
import { recover } from "./submit";
export function Recovery({
  token,
  role,
  slug,
}: {
  token?: string;
  role: string;
  slug: string | null;
}) {
  const [message, action, pending] = useActionState(recover, "");
  return (
    <form className="space-y-4" action={action}>
      <input type="hidden" name="role" value={role} />
      {token ? (
        <>
          <input name="token" type="hidden" value={token} />
          <Input
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </>
      ) : (
        <>
          {!slug && <Input label="Store address (subdomain)" name="slug" required />}
          <Input label="Email" name="email" type="email" required />
        </>
      )}
      <Button type="submit" loading={pending}>{token ? "Save password" : "Send reset link"}</Button>
      <p role="status">{message}</p>
      <a className="text-signal" href={role === "staff" ? "/admin/login" : "/account/login"}>
        Back to login
      </a>
    </form>
  );
}
