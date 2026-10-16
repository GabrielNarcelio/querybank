import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Ctx = { supabase: any; userId: string };

async function assertAdmin(context: Ctx) {
  const { data: profile } = await context.supabase
    .from("profiles")
    .select("role")
    .eq("id", context.userId)
    .maybeSingle();
  if (profile?.role !== "admin") throw new Error("Apenas administradores podem gerenciar usuários");
}

export const createUserFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { email: string; password: string; role: "admin" | "support" }) => input)
  .handler(async ({ data, context }) => {
    const email = data.email.trim().toLowerCase();
    if (!email || !email.includes("@")) throw new Error("E-mail inválido");
    if (!data.password || data.password.length < 6) throw new Error("A senha precisa de pelo menos 6 caracteres");

    await assertAdmin(context as Ctx);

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

export const updateUserFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; email?: string; password?: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);

    const attrs: { email?: string; password?: string; email_confirm?: boolean } = {};
    if (data.email?.trim()) {
      const email = data.email.trim().toLowerCase();
      if (!email.includes("@")) throw new Error("E-mail inválido");
      attrs.email = email;
      attrs.email_confirm = true;
    }
    if (data.password) {
      if (data.password.length < 6) throw new Error("A senha precisa de pelo menos 6 caracteres");
      attrs.password = data.password;
    }
    if (!attrs.email && !attrs.password) throw new Error("Nada para alterar");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.id, attrs);
    if (error) throw new Error(error.message);

    if (attrs.email) {
      await supabaseAdmin.from("profiles").update({ email: attrs.email }).eq("id", data.id);
    }
    return { ok: true };
  });

export const deleteUserFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    if (data.id === (context as Ctx).userId) throw new Error("Você não pode excluir a própria conta");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
