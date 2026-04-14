"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  FolderKanban,
  Plus,
  Loader2,
  Globe,
  DollarSign,
  AppWindow,
  Kanban,
  Trash2,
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

interface Project {
  id: string;
  name: string;
  description: string | null;
  budget: string | null;
  currency: string;
  color: string | null;
  createdAt: string;
  applications?: { id: string; name: string; status: string; domain: string | null }[];
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newBudget, setNewBudget] = useState("");
  const [newColor, setNewColor] = useState("#3b82f6");
  const [creating, setCreating] = useState(false);

  const fetchProjects = useCallback(async () => {
    try {
      const res = await fetch("/api/projects");
      if (res.ok) {
        const data = await res.json();
        // Fetch details with applications for each project
        const detailed = await Promise.all(
          data.map(async (p: Project) => {
            const detailRes = await fetch(`/api/projects/${p.id}`);
            return detailRes.ok ? detailRes.json() : p;
          })
        );
        setProjects(detailed);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc.trim() || undefined,
          budget: newBudget || undefined,
          color: newColor,
        }),
      });

      if (res.ok) {
        setNewName("");
        setNewDesc("");
        setNewBudget("");
        setShowCreate(false);
        fetchProjects();
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(projectId: string, projectName: string) {
    if (
      !confirm(
        `Tem certeza que deseja excluir "${projectName}"? Todas as tasks, apps e ambientes serao removidos.`
      )
    )
      return;

    const res = await fetch(`/api/projects/${projectId}`, {
      method: "DELETE",
    });

    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
            <FolderKanban className="h-6 w-6" />
            Projetos
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Gerencie seus projetos e aplicacoes
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4" />
          Novo Projeto
        </Button>
      </div>

      {/* Create form */}
      {showCreate && (
        <Card>
          <form onSubmit={handleCreate}>
            <CardHeader>
              <CardTitle className="text-base">Criar Projeto</CardTitle>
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
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="Meu Projeto"
                    autoFocus
                  />
                </div>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className="mb-1 block text-sm font-medium text-foreground">
                      Budget (opcional)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={newBudget}
                      onChange={(e) => setNewBudget(e.target.value)}
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      placeholder="0.00"
                    />
                  </div>
                  <div className="w-20">
                    <label className="mb-1 block text-sm font-medium text-foreground">
                      Cor
                    </label>
                    <input
                      type="color"
                      value={newColor}
                      onChange={(e) => setNewColor(e.target.value)}
                      className="h-[38px] w-full cursor-pointer rounded-lg border border-input"
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-foreground">
                  Descricao (opcional)
                </label>
                <textarea
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  rows={2}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Descreva o projeto..."
                />
              </div>
            </CardContent>
            <CardFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowCreate(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={creating || !newName.trim()}>
                {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                Criar
              </Button>
            </CardFooter>
          </form>
        </Card>
      )}

      {/* Projects grid */}
      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-16">
          <FolderKanban className="h-12 w-12 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-medium text-foreground">
            Nenhum projeto criado
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Crie seu primeiro projeto para organizar aplicacoes e tarefas
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <Card key={project.id} className="group relative">
              {/* Color bar */}
              <div
                className="absolute left-0 top-0 h-1 w-full rounded-t-xl"
                style={{ backgroundColor: project.color || "#3b82f6" }}
              />

              <CardHeader className="pt-5">
                <div className="flex items-start justify-between">
                  <Link href={`/projects/${project.id}`}>
                    <CardTitle className="text-base hover:text-primary transition-colors">
                      {project.name}
                    </CardTitle>
                  </Link>
                  <button
                    onClick={() => handleDelete(project.id, project.name)}
                    className="rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                    title="Excluir projeto"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {project.description && (
                  <CardDescription className="line-clamp-2">
                    {project.description}
                  </CardDescription>
                )}
              </CardHeader>

              <CardContent>
                <div className="space-y-2 text-sm">
                  {/* Applications count */}
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <AppWindow className="h-3.5 w-3.5" />
                      Aplicacoes
                    </span>
                    <span className="text-foreground">
                      {project.applications?.length || 0}
                    </span>
                  </div>

                  {/* Domains */}
                  {project.applications &&
                    project.applications.filter((a) => a.domain).length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {project.applications
                          .filter((a) => a.domain)
                          .slice(0, 3)
                          .map((app) => (
                            <Badge
                              key={app.id}
                              variant="outline"
                              className="text-[10px]"
                            >
                              <Globe className="mr-0.5 h-2.5 w-2.5" />
                              {app.domain}
                            </Badge>
                          ))}
                      </div>
                    )}

                  {/* Budget */}
                  {project.budget && (
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <DollarSign className="h-3.5 w-3.5" />
                        Budget
                      </span>
                      <span className="text-foreground">
                        {project.currency}{" "}
                        {parseFloat(project.budget).toLocaleString("pt-BR", {
                          minimumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  )}
                </div>
              </CardContent>

              <CardFooter className="gap-2 border-t border-border pt-3">
                <Link
                  href={`/projects/${project.id}`}
                  className="flex-1 rounded-lg border border-border py-1.5 text-center text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                >
                  <AppWindow className="mr-1 inline h-3 w-3" />
                  Detalhes
                </Link>
                <Link
                  href={`/kanban?project=${project.id}`}
                  className="flex-1 rounded-lg border border-border py-1.5 text-center text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                >
                  <Kanban className="mr-1 inline h-3 w-3" />
                  Kanban
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
