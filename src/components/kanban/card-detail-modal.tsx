"use client";

import { useState } from "react";
import {
  X,
  Trash2,
  Save,
  ExternalLink,
  Bug,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Task, TaskStatus, TaskPriority } from "@/types";

interface CardDetailModalProps {
  task: Task;
  onClose: () => void;
  onSave: (task: Task) => void;
  onDelete: (taskId: string) => void;
}

const statusOptions: { value: TaskStatus; label: string }[] = [
  { value: "ideas", label: "Ideias" },
  { value: "backlog", label: "Backlog" },
  { value: "in_progress", label: "Em Progresso" },
  { value: "review", label: "Revisao" },
  { value: "production", label: "Em Producao" },
  { value: "done", label: "Concluido" },
];

const priorityOptions: { value: TaskPriority; label: string }[] = [
  { value: "critical", label: "Critico" },
  { value: "high", label: "Alta" },
  { value: "medium", label: "Media" },
  { value: "low", label: "Baixa" },
];

export function CardDetailModal({
  task,
  onClose,
  onSave,
  onDelete,
}: CardDetailModalProps) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description || "");
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [priority, setPriority] = useState<TaskPriority>(task.priority);
  const [tags, setTags] = useState((task.tags as string[] | null)?.join(", ") || "");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    onSave({
      ...task,
      title,
      description: description || null,
      status,
      priority,
      tags: tags
        ? tags.split(",").map((t) => t.trim()).filter(Boolean)
        : null,
    });
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="mx-4 w-full max-w-lg rounded-xl border border-border bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-lg font-semibold text-foreground">
            Detalhes da Tarefa
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-6 py-4">
          {/* Title */}
          <div>
            <label className="mb-1 block text-sm font-medium text-foreground">
              Titulo
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          {/* Description */}
          <div>
            <label className="mb-1 block text-sm font-medium text-foreground">
              Descricao
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="Descreva a tarefa..."
            />
          </div>

          {/* Status + Priority row */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {statusOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">
                Prioridade
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {priorityOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className="mb-1 block text-sm font-medium text-foreground">
              Tags (separadas por virgula)
            </label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="bug, infra, feature"
            />
          </div>

          {/* Error context (read-only, from webhook) */}
          {task.errorLink && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
              <div className="mb-2 flex items-center gap-2">
                <Bug className="h-4 w-4 text-destructive" />
                <span className="text-sm font-medium text-destructive">
                  Erro Vinculado
                </span>
              </div>
              <a
                href={task.errorLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-xs text-blue-400 hover:underline"
              >
                <ExternalLink className="h-3 w-3" />
                {task.errorLink}
              </a>
              {task.errorPayload != null && (
                <pre className="mt-2 max-h-32 overflow-auto rounded bg-background p-2 text-xs text-muted-foreground">
                  {JSON.stringify(task.errorPayload as Record<string, unknown>, null, 2)}
                </pre>
              )}
            </div>
          )}

          {/* Metadata */}
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span>
              Criado: {new Date(task.createdAt).toLocaleDateString("pt-BR")}
            </span>
            <span>
              Atualizado:{" "}
              {new Date(task.updatedAt).toLocaleDateString("pt-BR")}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border px-6 py-4">
          <Button
            variant="ghost"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => onDelete(task.id)}
          >
            <Trash2 className="h-4 w-4" />
            Excluir
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button onClick={handleSave} disabled={saving || !title.trim()}>
              <Save className="h-4 w-4" />
              Salvar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
