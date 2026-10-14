import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "QueryBank — Repositório de queries SQL" },
      { name: "description", content: "Guarde queries SQL que funcionam e associe-as aos clientes certos." },
      { property: "og:title", content: "QueryBank — Repositório de queries SQL" },
      { property: "og:description", content: "Guarde queries SQL que funcionam e associe-as aos clientes certos." },
    ],
  }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    throw redirect({ to: data.user ? "/dashboard" : "/auth" });
  },
});
