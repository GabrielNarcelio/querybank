import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { QueryRow } from "@/components/QueryDialog";

export const companiesQuery = queryOptions({
  queryKey: ["companies"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("companies")
      .select("id, name, description, created_at, company_queries(count)")
      .order("name");
    if (error) throw error;
    return data.map((c) => ({
      ...c,
      query_count: (c.company_queries as unknown as { count: number }[])?.[0]?.count ?? 0,
    }));
  },
});

export const queriesQuery = queryOptions({
  queryKey: ["queries"],
  queryFn: async (): Promise<QueryRow[]> => {
    const { data, error } = await supabase
      .from("queries")
      .select("id, title, description, sql_code, created_at, company_queries(companies(id, name))")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data.map((q) => ({
      id: q.id,
      title: q.title,
      description: q.description,
      sql_code: q.sql_code,
      created_at: q.created_at,
      companies: (q.company_queries ?? [])
        .map((cq) => cq.companies)
        .filter(Boolean) as { id: string; name: string }[],
    }));
  },
});
