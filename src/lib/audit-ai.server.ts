import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";

const MODEL = "openai/gpt-6-astra";

export async function askAuditModel(apiKey: string, question: string, logJson: string) {
  const provider = createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
  });
  const result = streamText({
    model: provider.responses(MODEL),
    instructions:
      "Você é um auditor de segurança. Responda sempre em português do Brasil, em markdown curto. " +
      "Use apenas os registros de auditoria fornecidos (ações de criar, editar e excluir contas de usuário). " +
      "Resuma as mudanças relevantes e, em uma seção 'Atividades incomuns', destaque padrões suspeitos " +
      "(muitas exclusões em sequência, ações fora do horário comercial de São Paulo, troca de e-mail seguida de senha, " +
      "criação de vários admins, etc.). Se nada for incomum, diga isso. Não invente dados.",
    messages: [
      { role: "user", content: `Registros de auditoria (JSON, horários em UTC):\n${logJson}\n\nPergunta: ${question}` },
    ],
    maxRetries: 0,
    providerOptions: {
      openai: {
        store: false,
        forceReasoning: true,
        reasoningEffort: "low",
        reasoningSummary: "auto",
        include: ["reasoning.encrypted_content"],
      },
    },
  });
  return await result.text;
}
