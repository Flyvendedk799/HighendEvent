"use client";
import { useActionState, type ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@rentora/ui";
import { saveDesk } from "@/lib/actions/desk";
export function DeskForm({
  operation,
  id,
  label,
  children,
}: {
  operation: string;
  id?: string;
  label: string;
  children?: ReactNode;
}) {
  const [state, action, pending] = useActionState(saveDesk, {});
  return (
    <form className="flex flex-wrap items-end gap-3" action={action}>
      <input type="hidden" name="operation" value={operation} />
      <input type="hidden" name="id" value={id} />
      {children}
      <Button type="submit" size="sm" loading={pending}>
        {label}
      </Button>
      <span role="status" className="text-sm">
        {state.error ?? (state.ok ? "Saved" : "")}
      </span>
    </form>
  );
}
export function AssetLabel({ url }: { url: string }) {
  return <QRCodeSVG value={url} size={112} marginSize={4} />;
}
export function PrintButton() {
  return <Button onClick={() => window.print()}>Print / Save PDF</Button>;
}
