"use client";

import { useTransition } from "react";
import { disconnectZoho } from "@/app/dashboard/integrations/zoho-actions";

export function ZohoDisconnectButton({ organizationId }: { organizationId: string }) {
  const [pending, start] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await disconnectZoho(organizationId);
          if (!res.ok) alert(res.error);
        })
      }
      className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
    >
      {pending ? "Disconnecting…" : "Disconnect Zoho"}
    </button>
  );
}
