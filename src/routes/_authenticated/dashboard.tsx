import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Building2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { QueriesTable } from "@/components/QueriesTable";
import { companiesQuery, queriesQuery } from "@/lib/data";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Início — QueryBank" }] }),
  component: Dashboard,
});

/** Case-insensitive "contains" for the global search box. */
const has = (t: string, s?: string | null) => !!s?.toLowerCase().includes(t);

function Dashboard() {
  const [term, setTerm] = useState("");
  const companies = useQuery(companiesQuery);
  const queries = useQuery(queriesQuery);
  const t = term.trim().toLowerCase();

  const filteredQueries = useMemo(
    () => (queries.data ?? []).filter((q) => has(t, q.title) || q.companies?.some((c) => has(t, c.name))),
    [queries.data, t],
  );
  const filteredCompanies = useMemo(
    () => (companies.data ?? []).filter((c) => has(t, c.name)),
    [companies.data, t],
  );

  return (
    <div className="space-y-10">
      <section className="grid-bg -mx-4 rounded-xl border px-6 py-10">
        <h1 className="text-3xl font-bold tracking-tight">Encontre a query certa.</h1>
        <p className="mt-1 text-muted-foreground">Busque por título da query ou nome da empresa.</p>
        <div className="relative mt-6 max-w-2xl">
          <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="ex.: faturamento, Acme..."
            className="h-12 bg-card pl-10 text-base"
          />
        </div>
      </section>

      {t && (
        <section className="space-y-3">
          <h2 className="font-mono text-sm uppercase tracking-widest text-muted-foreground">
            Queries · {filteredQueries.length}
          </h2>
          <QueriesTable queries={filteredQueries} />
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-mono text-sm uppercase tracking-widest text-muted-foreground">
          Empresas · {filteredCompanies.length}
        </h2>
        {companies.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-28" />)}
          </div>
        ) : filteredCompanies.length === 0 ? (
          <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Nenhuma empresa cadastrada.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCompanies.map((c) => (
              <Link key={c.id} to="/companies/$id" params={{ id: c.id }}>
                <Card className="h-full transition-colors hover:border-primary">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Building2 className="h-4 w-4 text-primary" /> {c.name}
                      </CardTitle>
                      <Badge variant="secondary" className="font-mono">{c.query_count}</Badge>
                    </div>
                    {c.description && <CardDescription className="line-clamp-2">{c.description}</CardDescription>}
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
