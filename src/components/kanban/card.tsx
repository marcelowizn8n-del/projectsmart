"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  GripVertical,
  AlertTriangle,
  Bug,
  Calendar,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Task } from "@/types";

interface KanbanCardProps {
  task: Task;
  onClick: (task: Task) => void;
}

const priorityConfig = {
  critical: { label: "Critico", variant: "destructive" as const },
  high: { label: "Alta", variant: "warning" as const },
  medium: { label: "Media", variant: "secondary" as const },
  low: { label: "Baixa", variant: "outline" as const },
};

export function KanbanCard({ task, onClick }: KanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: { type: "task", task },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const priority = priorityConfig[task.priority];

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group cursor-pointer rounded-lg border border-border bg-card p-3 shadow-sm transition-shadow hover:shadow-md ${
        isDragging ? "z-50 shadow-lg" : ""
      }`}
      onClick={() => onClick(task)}
    >
      <div className="flex items-start gap-2">
        {/* Drag handle */}
        <button
          className="mt-0.5 cursor-grab touch-none text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>

        <div className="min-w-0 flex-1">
          {/* Title */}
          <p className="text-sm font-medium text-foreground line-clamp-2">
            {task.title}
          </p>

          {/* Description preview */}
          {task.description && (
            <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
              {task.description}
            </p>
          )}

          {/* Footer: priority + tags + indicators */}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Badge variant={priority.variant} className="text-[10px] px-1.5 py-0">
              {priority.label}
            </Badge>

            {task.errorLink && (
              <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
                <Bug className="mr-0.5 h-3 w-3" />
                Bug
              </Badge>
            )}

            {(task.tags as string[] | null)?.map((tag) => (
              <Badge
                key={tag}
                variant="outline"
                className="text-[10px] px-1.5 py-0"
              >
                {tag}
              </Badge>
            ))}
          </div>

          {/* Due date */}
          {task.dueDate && (
            <div className="mt-1.5 flex items-center gap-1 text-[10px] text-muted-foreground">
              <Calendar className="h-3 w-3" />
              {new Date(task.dueDate).toLocaleDateString("pt-BR")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Overlay card shown while dragging (rendered in DragOverlay)
 */
export function KanbanCardOverlay({ task }: { task: Task }) {
  const priority = priorityConfig[task.priority];

  return (
    <div className="w-72 rotate-2 rounded-lg border border-primary bg-card p-3 shadow-xl">
      <div className="flex items-start gap-2">
        <GripVertical className="mt-0.5 h-4 w-4 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground line-clamp-2">
            {task.title}
          </p>
          <div className="mt-2 flex items-center gap-1.5">
            <Badge variant={priority.variant} className="text-[10px] px-1.5 py-0">
              {priority.label}
            </Badge>
          </div>
        </div>
      </div>
    </div>
  );
}
