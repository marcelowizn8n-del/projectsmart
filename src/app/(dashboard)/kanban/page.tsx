"use client";

import { useState, useEffect, useCallback } from "react";
import { Kanban, Plus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { KanbanBoard } from "@/components/kanban/board";
import type { Project, KanbanColumn } from "@/types";

export default function KanbanPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null
  );
  const [columns, setColumns] = useState<KanbanColumn[]>([]);
  const [loading, setLoading] = useState(true);
  const [boardLoading, setBoardLoading] = useState(false);

  // Load projects
  useEffect(() => {
    async function loadProjects() {
      try {
        const res = await fetch("/api/projects");
        if (res.ok) {
          const data = await res.json();
          setProjects(data);
          if (data.length > 0) {
            setSelectedProjectId(data[0].id);
          }
        }
      } finally {
        setLoading(false);
      }
    }
    loadProjects();
  }, []);

  // Load board when project changes
  const loadBoard = useCallback(async () => {
    if (!selectedProjectId) return;
    setBoardLoading(true);

    try {
      const res = await fetch(`/api/kanban?projectId=${selectedProjectId}`);
      if (res.ok) {
        const data = await res.json();
        setColumns(data);
      }
    } finally {
      setBoardLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  async function handleCreateProject() {
    const name = prompt("Nome do projeto:");
    if (!name?.trim()) return;

    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });

    if (res.ok) {
      const project = await res.json();
      setProjects((prev) => [project, ...prev]);
      setSelectedProjectId(project.id);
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
    <div className="flex h-full flex-col space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
              <Kanban className="h-6 w-6" />
              Kanban
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Gerenciamento visual de tarefas
            </p>
          </div>

          {/* Project selector */}
          {projects.length > 0 && (
            <select
              value={selectedProjectId || ""}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <Button onClick={handleCreateProject}>
          <Plus className="h-4 w-4" />
          Novo Projeto
        </Button>
      </div>

      {/* Board */}
      {projects.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border">
          <Kanban className="h-12 w-12 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-medium text-foreground">
            Nenhum projeto criado
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Crie um projeto para comecar a organizar suas tarefas
          </p>
          <Button className="mt-4" onClick={handleCreateProject}>
            <Plus className="h-4 w-4" />
            Criar Projeto
          </Button>
        </div>
      ) : boardLoading ? (
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="flex-1 overflow-hidden">
          <KanbanBoard
            columns={columns}
            projectId={selectedProjectId!}
            onRefresh={loadBoard}
          />
        </div>
      )}
    </div>
  );
}
