import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { SqlCode } from "@/components/SqlCode";

export type QueryRow = {
  id: string;
  title: string;
  description: string | null;
  sql_code: string;
  created_at: string;
  companies?: { id: string; name: string }[];
};

export function QueryDialog({ query, onOpenChange }: { query: QueryRow | null; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={!!query} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        {query && (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl">{query.title}</DialogTitle>
              {query.description && <DialogDescription>{query.description}</DialogDescription>}
            </DialogHeader>
            {query.companies && query.companies.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {query.companies.map((c) => (
                  <Badge key={c.id} variant="secondary">{c.name}</Badge>
                ))}
              </div>
            )}
            <SqlCode code={query.sql_code} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
