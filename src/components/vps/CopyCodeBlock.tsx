"use client";

import { useState } from "react";
import { Check, Copy, AlertCircle } from "lucide-react";

export default function CopyCodeBlock({ title, code }: { title: string; code: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText && window.isSecureContext) {
        await navigator.clipboard.writeText(code);
      } else {
        const field = document.createElement("textarea");
        field.value = code;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        field.style.pointerEvents = "none";
        document.body.appendChild(field);
        field.select();
        field.setSelectionRange(0, field.value.length);
        const copied = document.execCommand("copy");
        document.body.removeChild(field);
        if (!copied) throw new Error("Browser denied clipboard access");
      }
      setStatus("copied");
      window.setTimeout(() => setStatus("idle"), 2200);
    } catch {
      setStatus("error");
    }
  };
  return <section className="overflow-hidden rounded-xl border border-[#DCE5F0] bg-[#191719]">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
      <p className="text-xs font-semibold text-white">{title}</p>
      <button type="button" onClick={copy} className="inline-flex min-h-10 items-center gap-2 rounded-md border border-white/20 px-3 text-xs font-semibold text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" aria-label={status === "copied" ? "Copied to clipboard" : "Copy code"}>
        {status === "copied" ? <Check className="h-3.5 w-3.5" /> : status === "error" ? <AlertCircle className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{status === "copied" ? "Copied" : status === "error" ? "Copy failed" : "Copy"}
      </button>
    </div>
    <pre className="overflow-x-auto p-4 text-xs leading-6 text-[#D1E4FF]"><code>{code}</code></pre>
    <p role="status" aria-live="polite" className={status === "error" ? "border-t border-red-400/30 px-4 py-2 text-xs text-red-200" : "sr-only"}>
      {status === "error" ? "Clipboard access was blocked. Select the code and copy it manually." : status === "copied" ? "Code copied." : ""}
    </p>
  </section>;
}
