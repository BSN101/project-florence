"use client";

import { useState, type ReactNode } from "react";
import { AlertCircle, Check, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";

type State = "idle" | "pending" | "done" | "error";

/**
 * Downloads a file without navigating. A plain link would start the top loader, which signals a
 * page change; instead the file is fetched, and saved through a detached link whose click never
 * reaches the loader's document listener. The button shows preparing, saved and failed states.
 */
export function DownloadButton({ href, label, icon, variant = "outline" }: {
  href: string;
  label: string;
  icon: ReactNode;
  variant?: "default" | "outline";
}) {
  const [state, setState] = useState<State>("idle");

  async function download() {
    if (state === "pending") return;
    setState("pending");
    try {
      const response = await fetch(href, { cache: "no-store" });
      if (!response.ok) throw new Error("Download failed");
      const blob = await response.blob();
      const filename = /filename="([^"]+)"/.exec(response.headers.get("content-disposition") ?? "")?.[1] ?? "download";
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      // Revoke after the browser has started saving.
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setState("done");
      setTimeout(() => setState((s) => (s === "done" ? "idle" : s)), 2500);
    } catch {
      setState("error");
    }
  }

  const status = {
    idle: { icon, text: label },
    pending: { icon: <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />, text: "Preparing…" },
    done: { icon: <Check className="size-4" aria-hidden="true" />, text: "Downloaded" },
    error: { icon: <AlertCircle className="size-4" aria-hidden="true" />, text: "Failed, try again" },
  }[state];

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size="sm"
        onClick={download}
        aria-busy={state === "pending"}
        aria-label={state === "idle" ? undefined : `${label}: ${status.text}`}
        className={`gap-2 text-xs max-sm:min-h-11 pointer-coarse:min-h-11 ${state === "pending" ? "pointer-events-none opacity-80" : ""}`}
      >
        {status.icon}
        {status.text}
      </Button>
      <span role="status" className="sr-only">
        {state === "pending" ? `Preparing ${label.replace(/^Download /, "")}` : state === "done" ? "Download started" : state === "error" ? "Download failed. Try again." : ""}
      </span>
    </>
  );
}
