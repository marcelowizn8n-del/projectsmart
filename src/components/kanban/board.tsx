"use client";

import { useState, useCallback } from "react";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { KanbanColumn } from "./column";
import { KanbanCardOverlay } from "./card";
import { CardDetailModal } from "./card-detail-modal";
import type { Task, TaskStatus, KanbanColumn as KanbanColumnType } from "@/types";

interface KanbanBoardProps {
  columns: KanbanColumnType[];
  projectId: string;
  onRefresh: () => void;
}

export function KanbanBoard({
  columns: initialColumns,
  projectId,
  onRefresh,
}: KanbanBoardProps) {
  const [columns, setColumns] = useState(initialColumns);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [showNewTaskModal, setShowNewTaskModal] = useState(false);
  const [newTaskStatus, setNewTaskStatus] = useState<TaskStatus>("ideas");

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Find which column a task is in
  const findColumnByTaskId = useCallback(
    (taskId: string): KanbanColumnType | undefined => {
      return columns.find((col) =>
        col.tasks.some((t) => t.id === taskId)
      );
    },
    [columns]
  );

  function handleDragStart(event: DragStartEvent) {
    const task = event.active.data.current?.task as Task | undefined;
    if (task) setActiveTask(task);
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    const activeColumn = findColumnByTaskId(activeId);
    // Over can be a column ID or a task ID
    const overColumn =
      columns.find((col) => col.id === overId) ||
      findColumnByTaskId(overId);

    if (!activeColumn || !overColumn || activeColumn.id === overColumn.id)
      return;

    // Move task between columns optimistically
    setColumns((prev) => {
      const sourceCol = prev.find((c) => c.id === activeColumn.id)!;
      const destCol = prev.find((c) => c.id === overColumn.id)!;

      const task = sourceCol.tasks.find((t) => t.id === activeId)!;
      const overIndex = destCol.tasks.findIndex((t) => t.id === overId);

      return prev.map((col) => {
        if (col.id === sourceCol.id) {
          return {
            ...col,
            tasks: col.tasks.filter((t) => t.id !== activeId),
          };
        }
        if (col.id === destCol.id) {
          const newTasks = [...col.tasks];
          const insertIndex = overIndex >= 0 ? overIndex : newTasks.length;
          newTasks.splice(insertIndex, 0, {
            ...task,
            status: col.id,
          });
          return { ...col, tasks: newTasks };
        }
        return col;
      });
    });
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveTask(null);

    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    // Find the column the task is now in
    const destColumn =
      columns.find((col) => col.id === overId) ||
      findColumnByTaskId(activeId);

    if (!destColumn) return;

    const taskIndex = destColumn.tasks.findIndex((t) => t.id === activeId);
    const newPosition = taskIndex >= 0 ? taskIndex : destColumn.tasks.length;

    // Persist to server
    try {
      await fetch("/api/kanban/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId: activeId,
          newStatus: destColumn.id,
          newPosition,
        }),
      });
    } catch (error) {
      console.error("Failed to persist reorder:", error);
      onRefresh(); // Revert to server state on error
    }
  }

  async function handleAddTask(status: TaskStatus) {
    const title = prompt("Titulo da tarefa:");
    if (!title?.trim()) return;

    try {
      const res = await fetch("/api/kanban", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          title: title.trim(),
          status,
          priority: "medium",
        }),
      });

      if (res.ok) {
        onRefresh();
      }
    } catch (error) {
      console.error("Failed to create task:", error);
    }
  }

  async function handleSaveTask(updatedTask: Task) {
    try {
      const res = await fetch("/api/kanban", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: updatedTask.id,
          title: updatedTask.title,
          description: updatedTask.description,
          status: updatedTask.status,
          priority: updatedTask.priority,
          tags: updatedTask.tags,
        }),
      });

      if (res.ok) {
        setSelectedTask(null);
        onRefresh();
      }
    } catch (error) {
      console.error("Failed to update task:", error);
    }
  }

  async function handleDeleteTask(taskId: string) {
    if (!confirm("Tem certeza que deseja excluir esta tarefa?")) return;

    try {
      const res = await fetch(`/api/kanban?id=${taskId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        setSelectedTask(null);
        onRefresh();
      }
    } catch (error) {
      console.error("Failed to delete task:", error);
    }
  }

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 overflow-x-auto pb-4">
          {columns.map((column) => (
            <KanbanColumn
              key={column.id}
              id={column.id}
              title={column.title}
              tasks={column.tasks}
              onTaskClick={setSelectedTask}
              onAddTask={handleAddTask}
            />
          ))}
        </div>

        <DragOverlay>
          {activeTask ? <KanbanCardOverlay task={activeTask} /> : null}
        </DragOverlay>
      </DndContext>

      {/* Task detail modal */}
      {selectedTask && (
        <CardDetailModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onSave={handleSaveTask}
          onDelete={handleDeleteTask}
        />
      )}
    </>
  );
}
