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
import { companiesQuery, queriesQuery } from "@/lib/data";
import { useCurrentUser } from "@/lib/auth";
import { createUserFn, updateUserFn, deleteUserFn } from "@/lib/users.functions";
import { askAuditFn } from "@/lib/audit-ai.functions";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Painel Admin — QueryBank" }] }),
  component: AdminPage,
});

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

function UsersAdmin({ currentId }: { currentId: string }) {
  const qc = useQueryClient();
  const { data = [] } = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id,email,role").order("email");
      if (error) throw error;
      return data;
    },
  });
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"admin" | "support">("support");
  const [creating, setCreating] = useState(false);
  const [editingUser, setEditingUser] = useState<{ id: string; email: string } | null>(null);
  const [editEmail, setEditEmail] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [saving, setSaving] = useState(false);

  async function setRole(id: string, role: "admin" | "support") {
    const { error } = await supabase.rpc("set_user_role", { _user_id: id, _role: role });
    if (error) { toast.error(error.message); return; }
    toast.success(role === "admin" ? "Usuário promovido a Admin" : "Usuário alterado para Suporte");
    qc.invalidateQueries();
  }

  async function saveUser(e: FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setSaving(true);
    try {
      const payload: { id: string; email?: string; password?: string } = { id: editingUser.id };
      if (editEmail !== editingUser.email) payload.email = editEmail;
      if (editPassword) payload.password = editPassword;
      await updateUserFn({ data: payload });
      toast.success("Usuário atualizado");
      setEditingUser(null);
      setEditPassword("");
      qc.invalidateQueries();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar usuário");
    } finally {
      setSaving(false);
    }
  }

  async function removeUser(id: string) {
    if (!confirm("Excluir este usuário? Ele perderá o acesso imediatamente.")) return;
    try {
      await deleteUserFn({ data: { id } });
      toast.success("Usuário excluído");
      qc.invalidateQueries();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir usuário");
    }
  }

  async function createUser(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await createUserFn({ data: { email: newEmail, password: newPassword, role: newRole } });
      toast.success("Usuário criado");
      setNewEmail("");
      setNewPassword("");
      setNewRole("support");
      qc.invalidateQueries();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao criar usuário");
    } finally {
      setCreating(false);
    }
  }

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
            <Button type="submit" disabled={creating}>{creating ? "Criando..." : "Criar usuário"}</Button>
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
                    <Button size="icon" variant="ghost" aria-label="Editar" onClick={() => { setEditingUser({ id: u.id, email: u.email ?? "" }); setEditEmail(u.email ?? ""); setEditPassword(""); }}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    {u.id !== currentId && (
                      <Button size="icon" variant="ghost" aria-label="Excluir" onClick={() => removeUser(u.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <AuditAssistant />
      <AuditLog />


      <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar usuário</DialogTitle></DialogHeader>
          <form onSubmit={saveUser} className="space-y-4">
            <div className="space-y-2"><Label>E-mail</Label><Input type="email" required value={editEmail} onChange={(e) => setEditEmail(e.target.value)} /></div>
            <div className="space-y-2">
              <Label>Nova senha</Label>
              <Input type="password" minLength={6} value={editPassword} onChange={(e) => setEditPassword(e.target.value)} placeholder="Deixe em branco para manter" />
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>
              <Button type="button" variant="ghost" onClick={() => setEditingUser(null)}>Cancelar</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const ACTION_LABEL: Record<string, { label: string; variant: "default" | "secondary" | "destructive" }> = {
  create: { label: "Criou", variant: "default" },
  update: { label: "Editou", variant: "secondary" },
  delete: { label: "Excluiu", variant: "destructive" },
};

function AuditAssistant() {
  const [question, setQuestion] = useState("Resuma as mudanças recentes e destaque atividades incomuns.");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  async function ask(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setAnswer("");
    try {
      const res = await askAuditFn({ data: { question } });
      setAnswer(res.answer);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao consultar a IA");
    } finally {
      setLoading(false);
    }
  }
  return (
    <Card className="lg:col-span-2">
      <CardHeader><CardTitle className="text-base">Pergunte à IA sobre a auditoria</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={ask} className="flex flex-col gap-2 sm:flex-row">
          <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ex.: Quem excluiu contas esta semana?" required maxLength={1000} />
          <Button type="submit" disabled={loading}>{loading ? "Analisando..." : "Perguntar"}</Button>
        </form>
        {answer && <div className="whitespace-pre-wrap rounded-md border bg-muted/30 p-4 text-sm">{answer}</div>}
      </CardContent>
    </Card>
  );
}

function AuditLog() {
  const { data = [] } = useQuery({
    queryKey: ["user-audit-log"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_audit_log")
        .select("id,actor_email,action,target_email,details,created_at")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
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

function CompaniesAdmin() {
  const qc = useQueryClient();
  const { data = [] } = useQuery(companiesQuery);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const reset = () => { setEditing(null); setName(""); setDescription(""); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const payload = { name: name.trim(), description: description.trim() || null };
    const { error } = editing
      ? await supabase.from("companies").update(payload).eq("id", editing)
      : await supabase.from("companies").insert(payload);
    if (error) { toast.error(error.message); return; }
    toast.success(editing ? "Empresa atualizada" : "Empresa criada");
    reset();
    qc.invalidateQueries();
  }

  async function remove(id: string) {
    if (!confirm("Excluir esta empresa?")) return;
    const { error } = await supabase.from("companies").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Empresa excluída");
    qc.invalidateQueries();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <Card>
        <CardHeader><CardTitle className="text-base">{editing ? "Editar empresa" : "Nova empresa"}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2"><Label>Nome</Label><Input required value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="space-y-2"><Label>Descrição</Label><Textarea value={description} onChange={(e) => setDescription(e.target.value)} /></div>
            <div className="flex gap-2">
              <Button type="submit">{editing ? "Salvar" : "Criar"}</Button>
              {editing && <Button type="button" variant="ghost" onClick={reset}>Cancelar</Button>}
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
                  <Button size="icon" variant="ghost" aria-label="Editar" onClick={() => { setEditing(c.id); setName(c.name); setDescription(c.description ?? ""); }}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" aria-label="Excluir" onClick={() => remove(c.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function QueriesAdmin() {
  const qc = useQueryClient();
  const { data: companies = [] } = useQuery(companiesQuery);
  const { data: queries = [] } = useQuery(queriesQuery);
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [sql, setSql] = useState("");
  const [selected, setSelected] = useState<string[]>([]);

  const reset = () => { setEditing(null); setTitle(""); setDescription(""); setSql(""); setSelected([]); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const payload = { title: title.trim(), description: description.trim() || null, sql_code: sql };
    let id = editing;
    if (editing) {
      const { error } = await supabase.from("queries").update(payload).eq("id", editing);
      if (error) { toast.error(error.message); return; }
      await supabase.from("company_queries").delete().eq("query_id", editing);
    } else {
      const { data, error } = await supabase.from("queries").insert(payload).select("id").single();
      if (error) { toast.error(error.message); return; }
      id = data.id;
    }
    if (selected.length && id) {
      const { error } = await supabase.from("company_queries").insert(selected.map((company_id) => ({ company_id, query_id: id! })));
      if (error) { toast.error(error.message); return; }
    }
    toast.success(editing ? "Query atualizada" : "Query criada");
    reset();
    qc.invalidateQueries();
  }

  async function remove(id: string) {
    if (!confirm("Excluir esta query?")) return;
    const { error } = await supabase.from("queries").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Query excluída");
    qc.invalidateQueries();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <Card>
        <CardHeader><CardTitle className="text-base">{editing ? "Editar query" : "Nova query"}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2"><Label>Título</Label><Input required value={title} onChange={(e) => setTitle(e.target.value)} /></div>
            <div className="space-y-2"><Label>Descrição</Label><Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="O que esse script faz?" /></div>
            <div className="space-y-2">
              <Label>Código SQL</Label>
              <Textarea required value={sql} onChange={(e) => setSql(e.target.value)} rows={10} spellCheck={false} className="bg-code font-mono text-sm text-code-foreground" placeholder="SELECT * FROM ..." />
            </div>
            <div className="space-y-2">
              <Label>Empresas vinculadas</Label>
              <div className="grid max-h-48 gap-2 overflow-auto rounded-md border p-3 sm:grid-cols-2">
                {companies.length === 0 && <span className="text-sm text-muted-foreground">Cadastre empresas primeiro.</span>}
                {companies.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={selected.includes(c.id)}
                      onCheckedChange={(v) => setSelected((s) => (v ? [...s, c.id] : s.filter((x) => x !== c.id)))}
                    />
                    {c.name}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit">{editing ? "Salvar" : "Criar"}</Button>
              {editing && <Button type="button" variant="ghost" onClick={reset}>Cancelar</Button>}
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
                  <Button size="icon" variant="ghost" aria-label="Editar" onClick={() => { setEditing(q.id); setTitle(q.title); setDescription(q.description ?? ""); setSql(q.sql_code); setSelected(q.companies?.map((c) => c.id) ?? []); }}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" aria-label="Excluir" onClick={() => remove(q.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
