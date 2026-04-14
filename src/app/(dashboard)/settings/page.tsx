"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  Settings,
  Users,
  Plus,
  Loader2,
  Trash2,
  Pencil,
  Shield,
  ShieldCheck,
  Save,
  X,
  KeyRound,
  Eye,
  EyeOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  totpVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function SettingsPage() {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Create form
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"member" | "admin">("member");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  // Edit form
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRole, setEditRole] = useState<"member" | "admin">("member");
  const [editPassword, setEditPassword] = useState("");
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/users");
      if (res.ok) {
        setUsers(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) fetchUsers();
    else setLoading(false);
  }, [isAdmin, fetchUsers]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateError("");

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          email: newEmail.trim().toLowerCase(),
          password: newPassword,
          role: newRole,
        }),
      });

      if (res.ok) {
        setNewName("");
        setNewEmail("");
        setNewPassword("");
        setNewRole("member");
        setShowCreate(false);
        fetchUsers();
      } else {
        const data = await res.json();
        setCreateError(data.error || "Erro ao criar usuario");
      }
    } finally {
      setCreating(false);
    }
  }

  function startEdit(user: User) {
    setEditingId(user.id);
    setEditName(user.name);
    setEditEmail(user.email);
    setEditRole(user.role as "member" | "admin");
    setEditPassword("");
    setShowEditPassword(false);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    setSaving(true);

    try {
      const body: Record<string, string> = {};
      const original = users.find((u) => u.id === editingId);

      if (editName.trim() !== original?.name) body.name = editName.trim();
      if (editEmail.trim().toLowerCase() !== original?.email)
        body.email = editEmail.trim().toLowerCase();
      if (editRole !== original?.role) body.role = editRole;
      if (editPassword) body.password = editPassword;

      if (Object.keys(body).length === 0) {
        setEditingId(null);
        return;
      }

      const res = await fetch(`/api/users/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        setEditingId(null);
        fetchUsers();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(userId: string, userName: string) {
    if (!confirm(`Excluir usuario "${userName}"? Esta acao nao pode ser desfeita.`))
      return;

    const res = await fetch(`/api/users/${userId}`, { method: "DELETE" });
    if (res.ok) {
      setUsers((prev) => prev.filter((u) => u.id !== userId));
    } else {
      const data = await res.json();
      alert(data.error || "Erro ao excluir usuario");
    }
  }

  const inputClass =
    "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
          <Settings className="h-6 w-6" />
          Configuracoes
        </h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Gerenciamento de usuarios e configuracoes do sistema
        </p>
      </div>

      {/* Users Management Section */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <Users className="h-5 w-5" />
            Usuarios
          </h2>
          {isAdmin && (
            <Button size="sm" onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4" />
              Novo Usuario
            </Button>
          )}
        </div>

        {!isAdmin ? (
          <Card>
            <CardContent className="py-8 text-center">
              <Shield className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">
                Apenas administradores podem gerenciar usuarios
              </p>
            </CardContent>
          </Card>
        ) : loading ? (
          <div className="flex h-32 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            {/* Create user form */}
            {showCreate && (
              <Card className="mb-4">
                <form onSubmit={handleCreate}>
                  <CardHeader>
                    <CardTitle className="text-base">Criar Usuario</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-sm font-medium text-foreground">
                          Nome
                        </label>
                        <input
                          type="text"
                          required
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          className={inputClass}
                          placeholder="Nome completo"
                          autoFocus
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-sm font-medium text-foreground">
                          Email
                        </label>
                        <input
                          type="email"
                          required
                          value={newEmail}
                          onChange={(e) => setNewEmail(e.target.value)}
                          className={inputClass}
                          placeholder="email@exemplo.com"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-sm font-medium text-foreground">
                          Senha
                        </label>
                        <div className="relative">
                          <input
                            type={showNewPassword ? "text" : "password"}
                            required
                            minLength={8}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className={inputClass}
                            placeholder="Minimo 8 caracteres"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          >
                            {showNewPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block text-sm font-medium text-foreground">
                          Permissao
                        </label>
                        <select
                          value={newRole}
                          onChange={(e) =>
                            setNewRole(e.target.value as "member" | "admin")
                          }
                          className={inputClass}
                        >
                          <option value="member">Membro</option>
                          <option value="admin">Administrador</option>
                        </select>
                      </div>
                    </div>
                    {createError && (
                      <p className="text-sm text-destructive">{createError}</p>
                    )}
                  </CardContent>
                  <CardFooter className="gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setShowCreate(false);
                        setCreateError("");
                      }}
                    >
                      Cancelar
                    </Button>
                    <Button type="submit" disabled={creating}>
                      {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                      Criar
                    </Button>
                  </CardFooter>
                </form>
              </Card>
            )}

            {/* Users list */}
            <div className="space-y-3">
              {users.map((user) => {
                const isEditing = editingId === user.id;
                const isSelf = user.id === session?.user?.id;

                if (isEditing) {
                  return (
                    <Card key={user.id}>
                      <form onSubmit={handleSaveEdit}>
                        <CardContent className="space-y-3 pt-6">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <div>
                              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                                Nome
                              </label>
                              <input
                                type="text"
                                required
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className={inputClass}
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                                Email
                              </label>
                              <input
                                type="email"
                                required
                                value={editEmail}
                                onChange={(e) => setEditEmail(e.target.value)}
                                className={inputClass}
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                                Permissao
                              </label>
                              <select
                                value={editRole}
                                onChange={(e) =>
                                  setEditRole(
                                    e.target.value as "member" | "admin"
                                  )
                                }
                                className={inputClass}
                                disabled={isSelf}
                              >
                                <option value="member">Membro</option>
                                <option value="admin">Administrador</option>
                              </select>
                            </div>
                          </div>
                          <div className="max-w-sm">
                            <label className="mb-1 block text-xs font-medium text-muted-foreground">
                              Nova senha (deixe vazio para manter)
                            </label>
                            <div className="relative">
                              <input
                                type={showEditPassword ? "text" : "password"}
                                minLength={8}
                                value={editPassword}
                                onChange={(e) => setEditPassword(e.target.value)}
                                className={inputClass}
                                placeholder="Nova senha..."
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setShowEditPassword(!showEditPassword)
                                }
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                              >
                                {showEditPassword ? (
                                  <EyeOff className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </button>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Button type="submit" size="sm" disabled={saving}>
                              {saving ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Save className="h-4 w-4" />
                              )}
                              Salvar
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setEditingId(null)}
                            >
                              <X className="h-4 w-4" />
                              Cancelar
                            </Button>
                          </div>
                        </CardContent>
                      </form>
                    </Card>
                  );
                }

                return (
                  <Card key={user.id} className="group">
                    <CardContent className="flex items-center gap-4 py-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <span className="text-sm font-semibold">
                          {user.name
                            .split(" ")
                            .map((n) => n[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase()}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-medium text-foreground">
                            {user.name}
                          </h3>
                          <Badge
                            variant={
                              user.role === "admin" ? "default" : "outline"
                            }
                            className="text-[10px]"
                          >
                            {user.role === "admin" ? (
                              <ShieldCheck className="mr-0.5 h-2.5 w-2.5" />
                            ) : null}
                            {user.role === "admin" ? "Admin" : "Membro"}
                          </Badge>
                          {user.totpVerified && (
                            <Badge variant="outline" className="text-[10px]">
                              <KeyRound className="mr-0.5 h-2.5 w-2.5" />
                              2FA
                            </Badge>
                          )}
                          {isSelf && (
                            <Badge variant="secondary" className="text-[10px]">
                              Voce
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {user.email}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => startEdit(user)}
                          title="Editar"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {!isSelf && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100"
                            onClick={() => handleDelete(user.id, user.name)}
                            title="Excluir"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {users.length === 0 && (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12">
                <Users className="h-8 w-8 text-muted-foreground" />
                <p className="mt-2 text-sm text-muted-foreground">
                  Nenhum usuario encontrado
                </p>
              </div>
            )}
          </>
        )}
      </div>

      {/* System Info */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-foreground">Sistema</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Versao</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-foreground">1.0.0</p>
              <p className="text-xs text-muted-foreground">VPS Panel</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Stack</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1">
                {["Next.js 15", "PostgreSQL 17", "Drizzle ORM", "Tailwind CSS"].map(
                  (tech) => (
                    <Badge key={tech} variant="outline" className="text-[10px]">
                      {tech}
                    </Badge>
                  )
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
