import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { BookOpen, FileUp, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";

type Doc = { id: string; title: string; category: string | null; content: string; created_at: string };
type NewDoc = Omit<Doc, "id" | "created_at">;
// Tabela nova: tipos gerados ainda não incluem knowledge_docs.
const docs = () => (supabase as unknown as { from: (t: string) => any }).from("knowledge_docs");

export const Route = createFileRoute("/_authenticated/knowledge")({
  head: () => ({ meta: [{ title: "Base de Conhecimento — QueryBank" }] }),
  component: Knowledge,
});

function Knowledge() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<NewDoc>({ title: "", category: "", content: "" });
  const list = useQuery({
    queryKey: ["knowledge_docs"],
    queryFn: async (): Promise<Doc[]> => {
      const { data, error } = await docs().select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const save = useMutation({
    mutationFn: async (rows: NewDoc[]) => {
      const { error } = await docs().insert(rows);
      if (error) throw error;
    },
    onSuccess: (_d, rows) => {
      qc.invalidateQueries({ queryKey: ["knowledge_docs"] });
      toast.success(rows.length > 1 ? `${rows.length} documentos importados` : "Documento salvo");
    },
    onError: (e: Error) => toast.error(`Erro ao salvar: ${e.message}`),
  });

  async function importFiles(files: FileList | null) {
    if (!files?.length) return;
    const valid = [...files].filter((f) => /\.(txt|md)$/i.test(f.name));
    if (valid.length < files.length) toast.error("Apenas arquivos .txt ou .md são aceitos");
    if (!valid.length) return;
    const rows = await Promise.all(
      valid.map(async (f) => ({
        title: f.name.replace(/\.(txt|md)$/i, ""),
        category: f.name.toLowerCase().endsWith(".md") ? "Markdown" : "Texto",
        content: await f.text(),
      })),
    );
    save.mutate(rows, { onSettled: () => fileRef.current && (fileRef.current.value = "") });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) { toast.error("Informe título e conteúdo"); return; }
    save.mutate([{ ...form, category: form.category?.trim() || null }], {
      onSuccess: () => setForm({ title: "", category: "", content: "" }),
    });
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Base de Conhecimento</h1>
          <p className="text-sm text-muted-foreground">Documentos de referência para gerar consultas SQL.</p>
        </div>
        <input ref={fileRef} type="file" accept=".txt,.md" multiple hidden onChange={(e) => importFiles(e.target.files)} />
        <Button variant="secondary" disabled={save.isPending} onClick={() => fileRef.current?.click()}>
          {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
          Importar .txt / .md
        </Button>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Novo documento</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input placeholder="Título" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <Input placeholder="Categoria (opcional)" value={form.category ?? ""} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            </div>
            <Textarea rows={5} placeholder="Conteúdo" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
            <Button type="submit" disabled={save.isPending} className="justify-self-start">
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {save.isPending ? "Salvando..." : "Salvar documento"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="font-mono text-sm uppercase tracking-widest text-muted-foreground">
          Documentos · {list.data?.length ?? 0}
        </h2>
        {list.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2">{[0, 1].map((i) => <Skeleton key={i} className="h-28" />)}</div>
        ) : list.isError ? (
          <p className="text-sm text-destructive">Não foi possível carregar os documentos.</p>
        ) : !list.data?.length ? (
          <div className="rounded-lg border border-dashed p-10 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 font-medium">Nenhum documento cadastrado ainda</p>
            <p className="text-sm text-muted-foreground">Adicione um documento acima ou importe arquivos .txt ou .md.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {list.data.map((d) => (
              <Card key={d.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base">{d.title}</CardTitle>
                    {d.category && <Badge variant="secondary">{d.category}</Badge>}
                  </div>
                  <CardDescription className="line-clamp-3 whitespace-pre-wrap">{d.content}</CardDescription>
                  <p className="text-xs text-muted-foreground">{new Date(d.created_at).toLocaleString("pt-BR")}</p>
                </CardHeader>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
