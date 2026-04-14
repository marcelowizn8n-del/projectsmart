import type { InferSelectModel, InferInsertModel } from "drizzle-orm";
import * as schema from "../../drizzle/schema";

// Select types (read from DB)
export type User = InferSelectModel<typeof schema.users>;
export type Project = InferSelectModel<typeof schema.projects>;
export type VpsNode = InferSelectModel<typeof schema.vpsNodes>;
export type Environment = InferSelectModel<typeof schema.environments>;
export type Container = InferSelectModel<typeof schema.containers>;
export type Application = InferSelectModel<typeof schema.applications>;
export type HealthLog = InferSelectModel<typeof schema.healthLogs>;
export type Task = InferSelectModel<typeof schema.tasks>;
export type DomainCheck = InferSelectModel<typeof schema.domainChecks>;
export type Alert = InferSelectModel<typeof schema.alerts>;
export type AuditLog = InferSelectModel<typeof schema.auditLogs>;

// Insert types (write to DB)
export type NewUser = InferInsertModel<typeof schema.users>;
export type NewProject = InferInsertModel<typeof schema.projects>;
export type NewVpsNode = InferInsertModel<typeof schema.vpsNodes>;
export type NewTask = InferInsertModel<typeof schema.tasks>;
export type NewApplication = InferInsertModel<typeof schema.applications>;
export type NewAlert = InferInsertModel<typeof schema.alerts>;
export type NewAuditLog = InferInsertModel<typeof schema.auditLogs>;

// Kanban specific
export type TaskStatus = (typeof schema.taskStatusEnum.enumValues)[number];
export type TaskPriority = (typeof schema.taskPriorityEnum.enumValues)[number];

export interface KanbanColumn {
  id: TaskStatus;
  title: string;
  tasks: Task[];
}

export interface KanbanBoard {
  projectId: string;
  columns: KanbanColumn[];
}
