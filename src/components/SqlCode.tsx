import { useMemo } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { tokenizeSql } from "@/lib/sql-highlight";

const cls = {
  keyword: "text-code-keyword font-semibold",
  string: "text-code-string",
  number: "text-code-number",
  comment: "text-code-comment italic",
  function: "text-code-function",
  text: "",
} as const;

export async function copySql(code: string) {
  try {
    await navigator.clipboard.writeText(code);
    toast.success("Query copiada!");
  } catch {
    toast.error("Não foi possível copiar");
  }
}

export function SqlCode({ code }: { code: string }) {
  const tokens = useMemo(() => tokenizeSql(code), [code]);
  return (
    <div className="relative overflow-hidden rounded-lg border bg-code text-code-foreground">
      <div className="flex items-center justify-between border-b border-border/40 px-4 py-2">
        <span className="font-mono text-xs uppercase tracking-widest text-code-comment">sql</span>
        <Button size="sm" onClick={() => copySql(code)}>
          <Copy className="h-4 w-4" /> Copiar
        </Button>
      </div>
      <pre className="max-h-[55vh] overflow-auto p-4 font-mono text-sm leading-relaxed">
        <code>
          {tokens.map((t, i) => (
            <span key={i} className={cls[t.type]}>
              {t.value}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
