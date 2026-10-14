import { useState } from "react";
import { Copy } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { QueryDialog, type QueryRow } from "@/components/QueryDialog";
import { copySql } from "@/components/SqlCode";

export function QueriesTable({ queries, showCompanies = true }: { queries: QueryRow[]; showCompanies?: boolean }) {
  const [open, setOpen] = useState<QueryRow | null>(null);
  if (queries.length === 0)
    return <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Nenhuma query encontrada.</p>;
  return (
    <>
      <div className="overflow-hidden rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Título</TableHead>
              {showCompanies && <TableHead className="hidden md:table-cell">Empresas</TableHead>}
              <TableHead className="hidden sm:table-cell">Criada em</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {queries.map((q) => (
              <TableRow key={q.id} className="cursor-pointer" onClick={() => setOpen(q)}>
                <TableCell>
                  <div className="font-medium">{q.title}</div>
                  {q.description && <div className="line-clamp-1 text-xs text-muted-foreground">{q.description}</div>}
                </TableCell>
                {showCompanies && (
                  <TableCell className="hidden md:table-cell">
                    <div className="flex flex-wrap gap-1">
                      {q.companies?.map((c) => <Badge key={c.id} variant="secondary">{c.name}</Badge>)}
                    </div>
                  </TableCell>
                )}
                <TableCell className="hidden font-mono text-xs text-muted-foreground sm:table-cell">
                  {new Date(q.created_at).toLocaleDateString("pt-BR")}
                </TableCell>
                <TableCell>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Copiar query"
                    onClick={(e) => {
                      e.stopPropagation();
                      copySql(q.sql_code);
                    }}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <QueryDialog query={open} onOpenChange={(o) => !o && setOpen(null)} />
    </>
  );
}
