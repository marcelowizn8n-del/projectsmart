"use client";

import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { KanbanCard } from "./card";
import type { Task, TaskStatus } from "@/types";

interface KanbanColumnProps {
  id: TaskStatus;
  title: string;
  tasks: Task[];
  onTaskClick: (task: Task) => void;
  onAddTask: (status: TaskStatus) => void;
}

const columnColors: Record<string, string> = {
  ideas: "bg-purple-500",
  backlog: "bg-zinc-500",
  in_progress: "bg-blue-500",
  review: "bg-yellow-500",
  production: "bg-green-500",
  done: "bg-emerald-600",
};

export function KanbanColumn({
  id,
  title,
  tasks,
  onTaskClick,
  onAddTask,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id,
    data: { type: "column", status: id },
  });

  const taskIds = tasks.map((t) => t.id);

  return (
    <div
      className={`flex w-72 flex-shrink-0 flex-col rounded-xl bg-muted/50 transition-colors ${
        isOver ? "bg-muted ring-2 ring-primary/30" : ""
      }`}
    >
      {/* Column header */}
      <div className="flex items-center justify-between px-3 py-3">
        <div className="flex items-center gap-2">
          <div className={`h-2.5 w-2.5 rounded-full ${columnColors[id]}`} />
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {tasks.length}
          </span>
        </div>
        <button
          onClick={() => onAddTask(id)}
          className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          title={`Adicionar tarefa em ${title}`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* Cards area */}
      <div
        ref={setNodeRef}
        className="flex flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2"
        style={{ minHeight: "120px" }}
      >
        <SortableContext
          items={taskIds}
          strategy={verticalListSortingStrategy}
        >
          {tasks.map((task) => (
            <KanbanCard key={task.id} task={task} onClick={onTaskClick} />
          ))}
        </SortableContext>

        {tasks.length === 0 && (
          <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border py-8">
            <p className="text-xs text-muted-foreground">
              Arraste tarefas aqui
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
