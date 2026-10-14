import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Building2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { QueriesTable } from "@/components/QueriesTable";
import { companiesQuery, queriesQuery } from "@/lib/data";

export const Route = createFileRoute("/_authenticated/companies/$id")({
  head: () => ({ meta: [{ title: "Empresa — QueryBank" }] }),
  component: CompanyPage,
});

function CompanyPage() {
  const { id } = Route.useParams();
  const companies = useQuery(companiesQuery);
  const queries = useQuery(queriesQuery);
  const company = companies.data?.find((c) => c.id === id);
  const list = (queries.data ?? []).filter((q) => q.companies?.some((c) => c.id === id));

  return (
    <div className="space-y-6">
      <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Voltar
      </Link>
      {companies.isLoading ? (
        <Skeleton className="h-16" />
      ) : !company ? (
        <p className="text-muted-foreground">Empresa não encontrada.</p>
      ) : (
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Building2 className="h-6 w-6 text-primary" /> {company.name}
          </h1>
          {company.description && <p className="mt-1 text-muted-foreground">{company.description}</p>}
        </div>
      )}
      {queries.isLoading ? <Skeleton className="h-40" /> : <QueriesTable queries={list} showCompanies={false} />}
    </div>
  );
}
