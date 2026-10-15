import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useCurrentUser() {
  return useQuery({
    queryKey: ["current-user"],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      const user = data.user;
      if (!user) return null;
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
      const isAdmin = profile?.role === "admin";
      return { id: user.id, email: user.email ?? "", isAdmin };
    },
  });
}
