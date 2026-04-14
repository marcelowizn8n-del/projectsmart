"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  AppWindow,
  Plus,
  Globe,
  GitBranch,
  Loader2,
  Trash2,
  ExternalLink,
  Kanban,
  Scan,
  Server,
  Pencil,
  Save,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Application {
  id: string;
  name: string;
  domain: string | null;
  techStack: string[] | null;
  status: string;
  version: string | null;
  repositoryUrl: string | null;
}

interface Environment {
  id: string;
  name: string;
  node: { id: string; name: string; host: string };
}

interface Project {
  id: string;
  name: string;
  description: string | null;
  budget: string | null;
  currency: string;
  color: string | null;
  applications: Application[];
  environments: Environment[];
}

const statusConfig: Record<string, { label: string; variant: "success" | "destructive" | "warning" | "outline" }> = {
  running: { label: "Rodando", variant: "success" },
  stopped: { label: "Parado", variant: "destructive" },
  deploying: { label: "Deploying", variant: "warning" },
  error: { label: "Erro", variant: "destructive" },
  unknown: { label: "Desconhecido", variant: "outline" },
};

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAddApp, setShowAddApp] = useState(false);
  const [newAppName, setNewAppName] = useState("");
  const [newAppDomain, setNewAppDomain] = useState("");
  const [newAppRepo, setNewAppRepo] = useState("");
  const [adding, setAdding] = useState(false);
  const [detecting, setDetecting] = useState<string | null>(null);

  const fetchProject = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      if (res.ok) {
        setProject(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  async function handleAddApp(e: React.FormEvent) {
    e.preventDefault();
    if (!newAppName.trim()) return;
    setAdding(true);

    try {
      const res = await fetch(`/api/projects/${projectId}/applications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newAppName.trim(),
          domain: newAppDomain.trim() || undefined,
          repositoryUrl: newAppRepo.trim() || undefined,
        }),
      });

      if (res.ok) {
        setNewAppName("");
        setNewAppDomain("");
        setNewAppRepo("");
        setShowAddApp(false);
        fetchProject();
      }
    } finally {
      setAdding(false);
    }
  }

  async function handleDeleteApp(appId: string, appName: string) {
    if (!confirm(`Excluir aplicacao "${appName}"?`)) return;

    await fetch(`/api/projects/${projectId}/applications`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: appId }),
    });

    fetchProject();
  }

  async function handleDetectStack(app: Application) {
    if (!app.domain) return;
    setDetecting(app.id);

    try {
      const res = await fetch("/api/detect-stack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: app.domain }),
      });

      if (res.ok) {
        const result = await res.json();
        const techs = result.technologies.map(
          (t: { name: string }) => t.name
        );

        if (techs.length > 0) {
          await fetch(`/api/projects/${projectId}/applications`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: app.id, techStack: techs }),
          });
          fetchProject();
        }
      }
    } finally {
      setDetecting(null);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex h-64 flex-col items-center justify-center">
        <p className="text-destructive">Projeto nao encontrado</p>
        <Link
          href="/projects"
          className="mt-4 text-sm text-muted-foreground hover:text-foreground"
        >
          Voltar para Projetos
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/projects"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <div
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: project.color || "#3b82f6" }}
              />
              <h1 className="text-2xl font-bold text-foreground">
                {project.name}
              </h1>
            </div>
            {project.description && (
              <p className="mt-0.5 text-sm text-muted-foreground">
                {project.description}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/kanban?project=${project.id}`}>
            <Button variant="outline">
              <Kanban className="h-4 w-4" />
              Kanban
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Aplicacoes</p>
                <p className="text-2xl font-bold text-foreground">
                  {project.applications.length}
                </p>
              </div>
              <AppWindow className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Ambientes</p>
                <p className="text-2xl font-bold text-foreground">
                  {project.environments.length}
                </p>
              </div>
              <Server className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Budget</p>
                <p className="text-2xl font-bold text-foreground">
                  {project.budget
                    ? `${project.currency} ${parseFloat(project.budget).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                    : "N/A"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Applications */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">Aplicacoes</h2>
          <Button size="sm" onClick={() => setShowAddApp(true)}>
            <Plus className="h-4 w-4" />
            Adicionar
          </Button>
        </div>

        {/* Add app form */}
        {showAddApp && (
          <Card className="mb-4">
            <form onSubmit={handleAddApp}>
              <CardContent className="grid grid-cols-1 gap-3 pt-6 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  autoFocus
                  value={newAppName}
                  onChange={(e) => setNewAppName(e.target.value)}
                  className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Nome da aplicacao"
                />
                <input
                  type="text"
                  value={newAppDomain}
                  onChange={(e) => setNewAppDomain(e.target.value)}
                  className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="dominio.com (opcional)"
                />
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={newAppRepo}
                    onChange={(e) => setNewAppRepo(e.target.value)}
                    className="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="https://github.com/... (opcional)"
                  />
                  <Button type="submit" disabled={adding || !newAppName.trim()}>
                    {adding ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setShowAddApp(false)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </form>
          </Card>
        )}

        {project.applications.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-12">
            <AppWindow className="h-8 w-8 text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">
              Nenhuma aplicacao neste projeto
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {project.applications.map((app) => {
              const status = statusConfig[app.status] || statusConfig.unknown;
              return (
                <Card key={app.id} className="group">
                  <CardContent className="flex items-center gap-4 py-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium text-foreground">
                          {app.name}
                        </h3>
                        <Badge variant={status.variant} className="text-[10px]">
                          {status.label}
                        </Badge>
                        {app.version && (
                          <span className="text-xs font-mono text-muted-foreground">
                            v{app.version}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        {app.domain && (
                          <span className="flex items-center gap-1">
                            <Globe className="h-3 w-3" />
                            {app.domain}
                          </span>
                        )}
                        {app.repositoryUrl && (
                          <a
                            href={app.repositoryUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 hover:text-foreground"
                          >
                            <GitBranch className="h-3 w-3" />
                            Repositorio
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                      </div>
                      {/* Tech stack badges */}
                      {(app.techStack as string[] | null) &&
                        (app.techStack as string[]).length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {(app.techStack as string[]).map((tech) => (
                              <Badge
                                key={tech}
                                variant="outline"
                                className="text-[10px]"
                              >
                                {tech}
                              </Badge>
                            ))}
                          </div>
                        )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {app.domain && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDetectStack(app)}
                          disabled={detecting !== null}
                          title="Detectar tech stack"
                        >
                          {detecting === app.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Scan className="h-4 w-4" />
                          )}
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100"
                        onClick={() => handleDeleteApp(app.id, app.name)}
                        title="Excluir"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Environments */}
      {project.environments.length > 0 && (
        <div>
          <h2 className="mb-4 text-lg font-semibold text-foreground">
            Ambientes
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {project.environments.map((env) => (
              <Card key={env.id}>
                <CardContent className="flex items-center justify-between py-4">
                  <div>
                    <p className="font-medium text-foreground">{env.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {env.node.name} ({env.node.host})
                    </p>
                  </div>
                  <Link href={`/nodes/${env.node.id}`}>
                    <Badge variant="outline" className="cursor-pointer">
                      <Server className="mr-1 h-3 w-3" />
                      Ver Node
                    </Badge>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
