import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Ctx = { supabase: any; userId: string; claims?: any };
type AuditEntry = {
  action: "create" | "update" | "delete";
  target_id?: string | null;
  target_email?: string | null;
  details?: string | null;
};

/** Admin-only gate: checks the caller's role, then hands out the privileged client. */
async function adminOnly(context: Ctx) {
  const { data: profile } = await context.supabase
    .from("profiles")
    .select("role")
    .eq("id", context.userId)
    .maybeSingle();
  if (profile?.role !== "admin") throw new Error("Apenas administradores podem gerenciar usuários");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function logAudit(admin: any, context: Ctx, entry: AuditEntry) {
  const { data: actor } = await admin.from("profiles").select("email").eq("id", context.userId).maybeSingle();
  await admin.from("user_audit_log").insert({
    actor_id: context.userId,
    actor_email: actor?.email ?? context.claims?.email ?? null,
    ...entry,
  });
}

export const createUserFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { email: string; password: string; role: "admin" | "support" }) => input)
  .handler(async ({ data, context }) => {
    const email = data.email.trim().toLowerCase();
    if (!email || !email.includes("@")) throw new Error("E-mail inválido");
    if (!data.password || data.password.length < 6) throw new Error("A senha precisa de pelo menos 6 caracteres");

    const admin = await adminOnly(context as Ctx);
    const { data: created, error } = await admin.auth.admin.createUser({ email, password: data.password, email_confirm: true });
    if (error) throw new Error(error.message);

    if (data.role === "admin" && created.user) {
      await admin.from("user_roles").delete().eq("user_id", created.user.id);
      const { error: roleError } = await admin
        .from("user_roles")
        .insert({ user_id: created.user.id, role: "admin" });
      if (roleError) throw new Error(roleError.message);
    }

    await logAudit(admin, context as Ctx, {
      action: "create",
      target_id: created.user?.id,
      target_email: email,
      details: `Permissão: ${data.role === "admin" ? "Admin" : "Suporte"}`,
    });
    return { id: created.user?.id, email };
  });

export const updateUserFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; email?: string; password?: string }) => input)
  .handler(async ({ data, context }) => {
    const admin = await adminOnly(context as Ctx);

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

    const { data: before } = await admin.from("profiles").select("email").eq("id", data.id).maybeSingle();
    const { error } = await admin.auth.admin.updateUserById(data.id, attrs);
    if (error) throw new Error(error.message);

    if (attrs.email) await admin.from("profiles").update({ email: attrs.email }).eq("id", data.id);

    const changes: string[] = [];
    if (attrs.email && attrs.email !== before?.email) changes.push(`E-mail: ${before?.email ?? "?"} → ${attrs.email}`);
    if (attrs.password) changes.push("Senha alterada");
    await logAudit(admin, context as Ctx, {
      action: "update",
      target_id: data.id,
      target_email: attrs.email ?? before?.email ?? null,
      details: changes.join("; ") || null,
    });
    return { ok: true };
  });

export const deleteUserFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const admin = await adminOnly(context as Ctx);
    if (data.id === (context as Ctx).userId) throw new Error("Você não pode excluir a própria conta");

    const { data: before } = await admin.from("profiles").select("email").eq("id", data.id).maybeSingle();
    const { error } = await admin.auth.admin.deleteUser(data.id);
    if (error) throw new Error(error.message);

    await logAudit(admin, context as Ctx, {
      action: "delete",
      target_id: data.id,
      target_email: before?.email ?? null,
    });
    return { ok: true };
  });
