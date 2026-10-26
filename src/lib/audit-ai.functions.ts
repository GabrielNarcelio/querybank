import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const askAuditFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { question: string }) => input)
  .handler(async ({ data, context }) => {
    const question = data.question?.trim().slice(0, 1000);
    if (!question) throw new Error("Escreva uma pergunta");
    const supabase = context.supabase as any;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Apenas administradores podem usar este recurso");

    const { data: logs, error } = await supabase
      .from("user_audit_log")
      .select("actor_email,action,target_email,details,created_at")
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) throw new Error(error.message);
    if (!logs?.length) return { answer: "Ainda não há registros no histórico de auditoria." };

    const apiKey = process.env['LOVABLE_API_KEY'];
    if (!apiKey) throw new Error("IA não configurada");
    const { askAuditModel } = await import("./audit-ai.server");
    try {
      return { answer: await askAuditModel(apiKey, question, JSON.stringify(logs)) };
    } catch (e: any) {
      const status = e?.statusCode ?? e?.status;
      console.error("audit AI error", status, e?.message);
      if (status === 429) throw new Error("Muitas solicitações. Tente novamente em instantes.");
      if (status === 402) throw new Error("Créditos de IA esgotados. Adicione créditos ao workspace.");
      if (status === 403) throw new Error(e?.message || "Acesso à IA negado.");
      throw new Error("Não foi possível gerar a análise agora.");
    }
  });
