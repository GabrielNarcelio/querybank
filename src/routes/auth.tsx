import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Database } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — QueryBank" },
      { name: "description", content: "Acesse o QueryBank, o repositório de queries SQL da equipe de suporte." },
      { property: "og:title", content: "Entrar — QueryBank" },
      { property: "og:description", content: "Acesse o repositório de queries SQL da equipe." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) { toast.error("E-mail ou senha inválidos"); return; }
    navigate({ to: "/dashboard" });
  }

  return (
    <div className="grid-bg flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <span className="mx-auto mb-2 grid h-11 w-11 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Database className="h-5 w-5" />
          </span>
          <CardTitle className="font-mono text-2xl">QueryBank</CardTitle>
          <CardDescription>Entre com sua conta</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2"><Label htmlFor="email">E-mail</Label><Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="pw">Senha</Label><Input id="pw" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
            <Button type="submit" className="w-full" disabled={loading}>Entrar</Button>
          </form>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Não tem conta? Peça a um administrador para criar uma para você.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
