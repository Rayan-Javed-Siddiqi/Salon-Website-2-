"use client";

import { useActionState, type ReactNode } from "react";
import { adminAction } from "../app/admin/actions";

export function AdminForm({ children, className, action, label = "Save changes", compact = false }: {
  children?: ReactNode;
  className?: string;
  action: string;
  label?: string;
  compact?: boolean;
}) {
  const [state, submit, pending] = useActionState(adminAction, {});
  return (
    <form action={submit} className={className}>
      <input type="hidden" name="action" value={action} />
      {children}
      <button type="submit" className={compact ? "admin-button admin-button-secondary" : "admin-button"} disabled={pending}>
        {pending ? "Saving…" : label}
      </button>
      {state.error && <p role="alert" className="admin-error">{state.error}</p>}
      {state.message && <p role="status" className="admin-success">{state.message}</p>}
    </form>
  );
}
