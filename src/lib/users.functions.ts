import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const createUserFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { email: string; password: string; role: "admin" | "support" }) => input)
  .handler(async ({ data, context }) => {
    const email = data.email.trim().toLowerCase();
    if (!email || !email.includes("@")) throw new Error("E-mail inválido");
    if (!data.password || data.password.length < 6) throw new Error("A senha precisa de pelo menos 6 caracteres");

    // Verify caller is an admin through the RLS-scoped client.
    const { data: profile } = await context.supabase
      .from("profiles")
      .select("role")
      .eq("id", context.userId)
      .maybeSingle();
    if (profile?.role !== "admin") throw new Error("Apenas administradores podem criar usuários");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: data.password,
      email_confirm: true,
    });
    if (error) throw new Error(error.message);

    if (data.role === "admin" && created.user) {
      const { error: roleError } = await supabaseAdmin
        .from("profiles")
        .update({ role: "admin" })
        .eq("id", created.user.id);
      if (roleError) throw new Error(roleError.message);
    }

    return { id: created.user?.id, email };
  });
