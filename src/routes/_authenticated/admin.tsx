import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { companiesQuery, queriesQuery } from "@/lib/data";
import { useCurrentUser } from "@/lib/auth";
import { createUserFn, updateUserFn, deleteUserFn } from "@/lib/users.functions";
import { askAuditFn } from "@/lib/audit-ai.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Painel Admin — QueryBank" }] }),
  component: AdminPage,
});

/* ----------------------------- shared helpers ----------------------------- */

const errMsg = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

/** Turns Supabase's `{ data, error }` into a throw, so mutations fail in one place. */
function unwrap<R extends { data: unknown; error: { message: string } | null }>(r: R): NonNullable<R["data"]> {
  if (r.error) throw new Error(r.error.message);
  return r.data as NonNullable<R["data"]>;
}

/** Busy flag + the toast/invalidate dance every admin mutation needs. */
function useAdminActions() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<unknown>, ok: string, fail: string) {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
      qc.invalidateQueries();
    } catch (e) {
      toast.error(errMsg(e, fail));
    } finally {
      setBusy(false);
    }
  }

  function confirmRun(message: string, fn: () => Promise<unknown>, ok: string, fail: string) {
    if (confirm(message)) void run(fn, ok, fail);
  }

  return { busy, run, confirmRun };
}

/** "Which row is being edited" plus its field values, with start/reset. */
function useEditForm<T>(initial: T) {
  const [editing, setEditing] = useState<string | null>(null);
  const [values, setValues] = useState<T>(initial);

  return {
    editing,
    values,
    patch: (p: Partial<T> | ((v: T) => Partial<T>)) =>
      setValues((v) => ({ ...v, ...(typeof p === "function" ? p(v) : p) })),
    reset: () => {
      setEditing(null);
      setValues(initial);
    },
    start: (id: string, v: T) => {
      setEditing(id);
      setValues(v);
    },
  };
}

const editBtn = (onEdit: () => void) => (
  <Button size="icon" variant="ghost" aria-label="Editar" onClick={onEdit}>
    <Pencil className="h-4 w-4" />
  </Button>
);

const delBtn = (onDelete: () => void) => (
  <Button size="icon" variant="ghost" aria-label="Excluir" onClick={onDelete}>
    <Trash2 className="h-4 w-4 text-destructive" />
  </Button>
);

/* ------------------------------- page shell ------------------------------- */

function AdminPage() {
  const { data: user, isLoading } = useCurrentUser();
  if (isLoading) return null;
  if (!user?.isAdmin) return <p className="text-muted-foreground">Acesso restrito a administradores.</p>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Painel do Admin</h1>
      <Tabs defaultValue="queries">
        <TabsList>
          <TabsTrigger value="queries">Queries</TabsTrigger>
          <TabsTrigger value="companies">Empresas</TabsTrigger>
          <TabsTrigger value="users">Usuários</TabsTrigger>
        </TabsList>
        <TabsContent value="queries" className="mt-6"><QueriesAdmin /></TabsContent>
        <TabsContent value="companies" className="mt-6"><CompaniesAdmin /></TabsContent>
        <TabsContent value="users" className="mt-6"><UsersAdmin currentId={user.id} /></TabsContent>
      </Tabs>
    </div>
  );
}

/* --------------------------------- users ---------------------------------- */

function UsersAdmin({ currentId }: { currentId: string }) {
  const { busy, run, confirmRun } = useAdminActions();
  const { data = [] } = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => unwrap(await supabase.from("profiles").select("id,email,role").order("email")),
  });
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"admin" | "support">("support");
  const form = useEditForm({ email: "", password: "" });
  const target = data.find((u) => u.id === form.editing);

  const setRole = (id: string, role: "admin" | "support") =>
    run(
      async () => unwrap(await supabase.rpc("set_user_role", { _user_id: id, _role: role })),
      role === "admin" ? "Usuário promovido a Admin" : "Usuário alterado para Suporte",
      "Erro ao alterar permissão",
    );

  const removeUser = (id: string) =>
    confirmRun(
      "Excluir este usuário? Ele perderá o acesso imediatamente.",
      () => deleteUserFn({ data: { id } }),
      "Usuário excluído",
      "Erro ao excluir usuário",
    );

  const saveUser = (e: FormEvent) => {
    e.preventDefault();
    if (!form.editing) return;
    const payload: { id: string; email?: string; password?: string } = { id: form.editing };
    if (form.values.email !== target?.email) payload.email = form.values.email;
    if (form.values.password) payload.password = form.values.password;
    return run(
      async () => {
        await updateUserFn({ data: payload });
        form.reset();
      },
      "Usuário atualizado",
      "Erro ao atualizar usuário",
    );
  };

  const createUser = (e: FormEvent) => {
    e.preventDefault();
    return run(
      async () => {
        await createUserFn({ data: { email: newEmail, password: newPassword, role: newRole } });
        setNewEmail("");
        setNewPassword("");
        setNewRole("support");
      },
      "Usuário criado",
      "Erro ao criar usuário",
    );
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <Card className="self-start">
        <CardHeader><CardTitle className="text-base">Novo usuário</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={createUser} className="space-y-4">
            <div className="space-y-2"><Label>E-mail</Label><Input type="email" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} /></div>
            <div className="space-y-2"><Label>Senha</Label><Input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></div>
            <div className="space-y-2">
              <Label>Permissão</Label>
              <Select value={newRole} onValueChange={(v) => setNewRole(v as "admin" | "support")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="support">Suporte</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" disabled={busy}>{busy ? "Criando..." : "Criar usuário"}</Button>
          </form>
        </CardContent>
      </Card>

      <div className="overflow-hidden rounded-lg border bg-card self-start">
        <Table>
          <TableHeader><TableRow><TableHead>E-mail</TableHead><TableHead>Permissão</TableHead><TableHead className="w-48" /></TableRow></TableHeader>
          <TableBody>
            {data.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-medium">{u.email}{u.id === currentId && <span className="ml-2 text-xs text-muted-foreground">(você)</span>}</TableCell>
                <TableCell><Badge variant={u.role === "admin" ? "default" : "secondary"}>{u.role === "admin" ? "Admin" : "Suporte"}</Badge></TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    {u.role === "admin" ? (
                      <Button size="sm" variant="outline" onClick={() => setRole(u.id, "support")}>Tornar Suporte</Button>
                    ) : (
                      <Button size="sm" onClick={() => setRole(u.id, "admin")}>Tornar Admin</Button>
                    )}
                    {editBtn(() => form.start(u.id, { email: u.email ?? "", password: "" }))}
                    {u.id !== currentId && delBtn(() => removeUser(u.id))}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <AuditAssistant />
      <AuditLog />

      <Dialog open={!!form.editing} onOpenChange={(open) => !open && form.reset()}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar usuário</DialogTitle></DialogHeader>
          <form onSubmit={saveUser} className="space-y-4">
            <div className="space-y-2"><Label>E-mail</Label><Input type="email" required value={form.values.email} onChange={(e) => form.patch({ email: e.target.value })} /></div>
            <div className="space-y-2">
              <Label>Nova senha</Label>
              <Input type="password" minLength={6} value={form.values.password} onChange={(e) => form.patch({ password: e.target.value })} placeholder="Deixe em branco para manter" />
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={busy}>{busy ? "Salvando..." : "Salvar"}</Button>
              <Button type="button" variant="ghost" onClick={form.reset}>Cancelar</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* --------------------------------- audit ---------------------------------- */

const ACTION_LABEL: Record<string, { label: string; variant: "default" | "secondary" | "destructive" }> = {
  create: { label: "Criou", variant: "default" },
  update: { label: "Editou", variant: "secondary" },
  delete: { label: "Excluiu", variant: "destructive" },
};

function AuditAssistant() {
  const { busy, run } = useAdminActions();
  const [question, setQuestion] = useState("Resuma as mudanças recentes e destaque atividades incomuns.");
  const [answer, setAnswer] = useState("");

  return (
    <Card className="lg:col-span-2">
      <CardHeader><CardTitle className="text-base">Pergunte à IA sobre a auditoria</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            return run(async () => setAnswer((await askAuditFn({ data: { question } })).answer), "", "Erro ao consultar a IA");
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ex.: Quem excluiu contas esta semana?" required maxLength={1000} />
          <Button type="submit" disabled={busy}>{busy ? "Analisando..." : "Perguntar"}</Button>
        </form>
        {answer && <div className="whitespace-pre-wrap rounded-md border bg-muted/30 p-4 text-sm">{answer}</div>}
      </CardContent>
    </Card>
  );
}

function AuditLog() {
  const { data = [] } = useQuery({
    queryKey: ["user-audit-log"],
    queryFn: async () =>
      unwrap(
        await supabase
          .from("user_audit_log")
          .select("id,actor_email,action,target_email,details,created_at")
          .order("created_at", { ascending: false })
          .limit(200),
      ),
  });

  return (
    <Card className="lg:col-span-2">
      <CardHeader><CardTitle className="text-base">Histórico de auditoria</CardTitle></CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma ação registrada ainda.</p>
        ) : (
          <Table>
            <TableHeader><TableRow><TableHead>Quando</TableHead><TableHead>Quem</TableHead><TableHead>Ação</TableHead><TableHead>Conta</TableHead><TableHead>Detalhes</TableHead></TableRow></TableHeader>
            <TableBody>
              {data.map((a) => {
                const act = ACTION_LABEL[a.action] ?? { label: a.action, variant: "secondary" as const };
                return (
                  <TableRow key={a.id}>
                    <TableCell className="whitespace-nowrap font-mono text-xs">{new Date(a.created_at).toLocaleString("pt-BR")}</TableCell>
                    <TableCell>{a.actor_email ?? "—"}</TableCell>
                    <TableCell><Badge variant={act.variant}>{act.label}</Badge></TableCell>
                    <TableCell className="font-medium">{a.target_email ?? "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{a.details ?? ""}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

/* ------------------------------- companies -------------------------------- */

function CompaniesAdmin() {
  const { busy, run, confirmRun } = useAdminActions();
  const { data = [] } = useQuery(companiesQuery);
  const form = useEditForm({ name: "", description: "" });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const payload = { name: form.values.name.trim(), description: form.values.description.trim() || null };
    return run(
      async () => {
        unwrap(
          await (form.editing
            ? supabase.from("companies").update(payload).eq("id", form.editing)
            : supabase.from("companies").insert(payload)),
        );
        form.reset();
      },
      form.editing ? "Empresa atualizada" : "Empresa criada",
      "Erro ao salvar empresa",
    );
  };

  const remove = (id: string) =>
    confirmRun(
      "Excluir esta empresa?",
      async () => unwrap(await supabase.from("companies").delete().eq("id", id)),
      "Empresa excluída",
      "Erro ao excluir empresa",
    );

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <Card>
        <CardHeader><CardTitle className="text-base">{form.editing ? "Editar empresa" : "Nova empresa"}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2"><Label>Nome</Label><Input required value={form.values.name} onChange={(e) => form.patch({ name: e.target.value })} /></div>
            <div className="space-y-2"><Label>Descrição</Label><Textarea value={form.values.description} onChange={(e) => form.patch({ description: e.target.value })} /></div>
            <div className="flex gap-2">
              <Button type="submit" disabled={busy}>{form.editing ? "Salvar" : "Criar"}</Button>
              {form.editing && <Button type="button" variant="ghost" onClick={form.reset}>Cancelar</Button>}
            </div>
          </form>
        </CardContent>
      </Card>
      <div className="overflow-hidden rounded-lg border bg-card">
        <Table>
          <TableHeader><TableRow><TableHead>Empresa</TableHead><TableHead>Queries</TableHead><TableHead className="w-24" /></TableRow></TableHeader>
          <TableBody>
            {data.map((c) => (
              <TableRow key={c.id}>
                <TableCell><div className="font-medium">{c.name}</div><div className="line-clamp-1 text-xs text-muted-foreground">{c.description}</div></TableCell>
                <TableCell className="font-mono">{c.query_count}</TableCell>
                <TableCell className="flex gap-1">
                  {editBtn(() => form.start(c.id, { name: c.name, description: c.description ?? "" }))}
                  {delBtn(() => remove(c.id))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

/* --------------------------------- queries -------------------------------- */

const emptyQuery = { title: "", description: "", sql: "", companyIds: [] as string[] };

function QueriesAdmin() {
  const { busy, run, confirmRun } = useAdminActions();
  const { data: companies = [] } = useQuery(companiesQuery);
  const { data: queries = [] } = useQuery(queriesQuery);
  const form = useEditForm(emptyQuery);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const { title, description, sql, companyIds } = form.values;
    const payload = { title: title.trim(), description: description.trim() || null, sql_code: sql };
    return run(
      async () => {
        let id = form.editing;
        if (id) {
          unwrap(await supabase.from("queries").update(payload).eq("id", id));
          unwrap(await supabase.from("company_queries").delete().eq("query_id", id));
        } else {
          id = unwrap(await supabase.from("queries").insert(payload).select("id").single()).id;
        }
        if (companyIds.length)
          unwrap(await supabase.from("company_queries").insert(companyIds.map((company_id) => ({ company_id, query_id: id! }))));
        form.reset();
      },
      form.editing ? "Query atualizada" : "Query criada",
      "Erro ao salvar query",
    );
  };

  const remove = (id: string) =>
    confirmRun(
      "Excluir esta query?",
      async () => unwrap(await supabase.from("queries").delete().eq("id", id)),
      "Query excluída",
      "Erro ao excluir query",
    );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <Card>
        <CardHeader><CardTitle className="text-base">{form.editing ? "Editar query" : "Nova query"}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2"><Label>Título</Label><Input required value={form.values.title} onChange={(e) => form.patch({ title: e.target.value })} /></div>
            <div className="space-y-2"><Label>Descrição</Label><Textarea value={form.values.description} onChange={(e) => form.patch({ description: e.target.value })} placeholder="O que esse script faz?" /></div>
            <div className="space-y-2">
              <Label>Código SQL</Label>
              <Textarea required value={form.values.sql} onChange={(e) => form.patch({ sql: e.target.value })} rows={10} spellCheck={false} className="bg-code font-mono text-sm text-code-foreground" placeholder="SELECT * FROM ..." />
            </div>
            <div className="space-y-2">
              <Label>Empresas vinculadas</Label>
              <div className="grid max-h-48 gap-2 overflow-auto rounded-md border p-3 sm:grid-cols-2">
                {companies.length === 0 && <span className="text-sm text-muted-foreground">Cadastre empresas primeiro.</span>}
                {companies.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={form.values.companyIds.includes(c.id)}
                      onCheckedChange={(v) =>
                        form.patch((s) => ({ companyIds: v ? [...s.companyIds, c.id] : s.companyIds.filter((x) => x !== c.id) }))
                      }
                    />
                    {c.name}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={busy}>{form.editing ? "Salvar" : "Criar"}</Button>
              {form.editing && <Button type="button" variant="ghost" onClick={form.reset}>Cancelar</Button>}
            </div>
          </form>
        </CardContent>
      </Card>
      <div className="overflow-hidden rounded-lg border bg-card self-start">
        <Table>
          <TableHeader><TableRow><TableHead>Query</TableHead><TableHead className="w-24" /></TableRow></TableHeader>
          <TableBody>
            {queries.map((q) => (
              <TableRow key={q.id}>
                <TableCell>
                  <div className="font-medium">{q.title}</div>
                  <div className="text-xs text-muted-foreground">{q.companies?.map((c) => c.name).join(", ") || "Sem empresa"}</div>
                </TableCell>
                <TableCell className="flex gap-1">
                  {editBtn(() =>
                    form.start(q.id, {
                      title: q.title,
                      description: q.description ?? "",
                      sql: q.sql_code,
                      companyIds: q.companies?.map((c) => c.id) ?? [],
                    }),
                  )}
                  {delBtn(() => remove(q.id))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
