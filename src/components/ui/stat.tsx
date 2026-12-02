import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";

/** A labelled figure with one line of detail; `aside` sits beside the label (e.g. a status). */
export function Stat({ label, value, detail, aside }: {
  label: string;
  value: string;
  detail: string;
  aside?: ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-1 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {aside}
      </div>
      <span className="font-heading text-xl font-semibold tracking-tight text-foreground tabular-nums">{value}</span>
      <span className="text-xs text-muted-foreground tabular-nums">{detail}</span>
    </Card>
  );
}
