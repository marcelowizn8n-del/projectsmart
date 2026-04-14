import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  integer,
  decimal,
  boolean,
  pgEnum,
  jsonb,
  index,
  real,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ============================================================
// ENUMS
// ============================================================

export const taskStatusEnum = pgEnum("task_status", [
  "ideas",
  "backlog",
  "in_progress",
  "review",
  "production",
  "done",
]);

export const taskPriorityEnum = pgEnum("task_priority", [
  "critical",
  "high",
  "medium",
  "low",
]);

export const appStatusEnum = pgEnum("app_status", [
  "running",
  "stopped",
  "deploying",
  "error",
  "unknown",
]);

export const alertSeverityEnum = pgEnum("alert_severity", [
  "critical",
  "warning",
  "info",
]);

export const auditActionEnum = pgEnum("audit_action", [
  "create",
  "update",
  "delete",
  "login",
  "login_failed",
  "2fa_setup",
  "2fa_verify",
  "ssh_connect",
  "container_start",
  "container_stop",
  "container_restart",
]);

// ============================================================
// USERS & AUTH
// ============================================================

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
  passwordHash: text("password_hash").notNull(),
  totpSecret: text("totp_secret"), // null = 2FA not yet set up
  totpVerified: boolean("totp_verified").default(false).notNull(),
  role: varchar("role", { length: 50 }).default("member").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  ipAddress: varchar("ip_address", { length: 45 }),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================================
// PROJECTS
// ============================================================

export const projects = pgTable("projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  budget: decimal("budget", { precision: 12, scale: 2 }),
  currency: varchar("currency", { length: 3 }).default("BRL").notNull(),
  color: varchar("color", { length: 7 }), // hex color for UI
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const projectsRelations = relations(projects, ({ many }) => ({
  applications: many(applications),
  tasks: many(tasks),
  environments: many(environments),
}));

// ============================================================
// VPS NODES (Worker Nodes)
// ============================================================

export const vpsNodes = pgTable("vps_nodes", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  host: varchar("host", { length: 255 }).notNull(), // IP or hostname
  sshPort: integer("ssh_port").default(22).notNull(),
  sshUser: varchar("ssh_user", { length: 100 }).default("root").notNull(),
  sshKeyType: varchar("ssh_key_type", { length: 20 }).default("ed25519").notNull(),
  sshPublicKey: text("ssh_public_key"),
  sshPrivateKeyPath: text("ssh_private_key_path"), // path on control plane
  os: varchar("os", { length: 100 }),
  provider: varchar("provider", { length: 100 }), // e.g., DigitalOcean, Hetzner
  region: varchar("region", { length: 100 }),
  totalCpuCores: integer("total_cpu_cores"),
  totalRamMb: integer("total_ram_mb"),
  totalDiskGb: integer("total_disk_gb"),
  isActive: boolean("is_active").default(true).notNull(),
  lastSeenAt: timestamp("last_seen_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const vpsNodesRelations = relations(vpsNodes, ({ many }) => ({
  containers: many(containers),
  healthLogs: many(healthLogs),
  environments: many(environments),
}));

// ============================================================
// ENVIRONMENTS (Project <-> Node mapping)
// ============================================================

export const environments = pgTable(
  "environments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    nodeId: uuid("node_id")
      .references(() => vpsNodes.id, { onDelete: "restrict" })
      .notNull(),
    name: varchar("name", { length: 100 }).notNull(), // e.g., "production", "staging"
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_env_project").on(table.projectId),
    index("idx_env_node").on(table.nodeId),
  ]
);

export const environmentsRelations = relations(environments, ({ one }) => ({
  project: one(projects, {
    fields: [environments.projectId],
    references: [projects.id],
  }),
  node: one(vpsNodes, {
    fields: [environments.nodeId],
    references: [vpsNodes.id],
  }),
}));

// ============================================================
// CONTAINERS (tracked on each node)
// ============================================================

export const containers = pgTable(
  "containers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    nodeId: uuid("node_id")
      .references(() => vpsNodes.id, { onDelete: "cascade" })
      .notNull(),
    applicationId: uuid("application_id").references(() => applications.id, {
      onDelete: "set null",
    }),
    dockerId: varchar("docker_id", { length: 64 }).notNull(), // Docker container ID
    name: varchar("name", { length: 255 }).notNull(),
    image: varchar("image", { length: 500 }).notNull(),
    status: varchar("status", { length: 50 }).notNull(), // running, exited, etc.
    ports: jsonb("ports"), // [{host: 8080, container: 80, protocol: "tcp"}]
    labels: jsonb("labels"), // Docker labels
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_container_node").on(table.nodeId),
    index("idx_container_app").on(table.applicationId),
  ]
);

export const containersRelations = relations(containers, ({ one }) => ({
  node: one(vpsNodes, {
    fields: [containers.nodeId],
    references: [vpsNodes.id],
  }),
  application: one(applications, {
    fields: [containers.applicationId],
    references: [applications.id],
  }),
}));

// ============================================================
// APPLICATIONS
// ============================================================

export const applications = pgTable(
  "applications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    domain: varchar("domain", { length: 255 }),
    techStack: jsonb("tech_stack"), // detected or manual: ["Next.js", "PostgreSQL"]
    status: appStatusEnum("status").default("unknown").notNull(),
    version: varchar("version", { length: 50 }),
    repositoryUrl: text("repository_url"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("idx_app_project").on(table.projectId)]
);

export const applicationsRelations = relations(
  applications,
  ({ one, many }) => ({
    project: one(projects, {
      fields: [applications.projectId],
      references: [projects.id],
    }),
    containers: many(containers),
    domainChecks: many(domainChecks),
  })
);

// ============================================================
// HEALTH LOGS (time-series from nodes)
// ============================================================

export const healthLogs = pgTable(
  "health_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    nodeId: uuid("node_id")
      .references(() => vpsNodes.id, { onDelete: "cascade" })
      .notNull(),
    cpuUsage: real("cpu_usage"), // percentage 0-100
    ramUsage: real("ram_usage"), // percentage 0-100
    ramUsedMb: integer("ram_used_mb"),
    diskUsage: real("disk_usage"), // percentage 0-100
    diskUsedGb: integer("disk_used_gb"),
    networkInBytes: integer("network_in_bytes"),
    networkOutBytes: integer("network_out_bytes"),
    uptime: integer("uptime"), // seconds
    loadAvg1: real("load_avg_1"),
    loadAvg5: real("load_avg_5"),
    loadAvg15: real("load_avg_15"),
    recordedAt: timestamp("recorded_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_health_node").on(table.nodeId),
    index("idx_health_recorded").on(table.recordedAt),
    index("idx_health_node_time").on(table.nodeId, table.recordedAt),
  ]
);

export const healthLogsRelations = relations(healthLogs, ({ one }) => ({
  node: one(vpsNodes, {
    fields: [healthLogs.nodeId],
    references: [vpsNodes.id],
  }),
}));

// ============================================================
// KANBAN TASKS
// ============================================================

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    assigneeId: uuid("assignee_id").references(() => users.id, {
      onDelete: "set null",
    }),
    title: varchar("title", { length: 500 }).notNull(),
    description: text("description"),
    status: taskStatusEnum("status").default("ideas").notNull(),
    priority: taskPriorityEnum("priority").default("medium").notNull(),
    position: integer("position").default(0).notNull(), // order within column
    errorLink: text("error_link"), // link to GlitchTip/Bugsink issue
    errorPayload: jsonb("error_payload"), // stack trace + context from webhook
    tags: jsonb("tags").$type<string[]>(), // ["bug", "infra", "feature"]
    dueDate: timestamp("due_date"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_task_project").on(table.projectId),
    index("idx_task_status").on(table.status),
    index("idx_task_assignee").on(table.assigneeId),
    index("idx_task_position").on(table.status, table.position),
  ]
);

export const tasksRelations = relations(tasks, ({ one }) => ({
  project: one(projects, {
    fields: [tasks.projectId],
    references: [projects.id],
  }),
  assignee: one(users, {
    fields: [tasks.assigneeId],
    references: [users.id],
  }),
}));

// ============================================================
// DOMAIN CHECKS (SSL + DNS audit results)
// ============================================================

export const domainChecks = pgTable(
  "domain_checks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    applicationId: uuid("application_id")
      .references(() => applications.id, { onDelete: "cascade" })
      .notNull(),
    domain: varchar("domain", { length: 255 }).notNull(),

    // SSL
    sslValid: boolean("ssl_valid"),
    sslIssuer: varchar("ssl_issuer", { length: 255 }),
    sslExpiresAt: timestamp("ssl_expires_at"),
    sslDaysRemaining: integer("ssl_days_remaining"),

    // DNS
    hasMx: boolean("has_mx"),
    hasSpf: boolean("has_spf"),
    spfLookupCount: integer("spf_lookup_count"), // must be <= 10
    hasDkim: boolean("has_dkim"),
    hasDmarc: boolean("has_dmarc"),
    dnsDetails: jsonb("dns_details"), // full audit result

    checkedAt: timestamp("checked_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_domain_app").on(table.applicationId),
    index("idx_domain_checked").on(table.checkedAt),
  ]
);

export const domainChecksRelations = relations(domainChecks, ({ one }) => ({
  application: one(applications, {
    fields: [domainChecks.applicationId],
    references: [applications.id],
  }),
}));

// ============================================================
// ALERTS
// ============================================================

export const alerts = pgTable(
  "alerts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    nodeId: uuid("node_id").references(() => vpsNodes.id, {
      onDelete: "cascade",
    }),
    applicationId: uuid("application_id").references(() => applications.id, {
      onDelete: "cascade",
    }),
    severity: alertSeverityEnum("severity").notNull(),
    title: varchar("title", { length: 500 }).notNull(),
    message: text("message"),
    source: varchar("source", { length: 100 }).notNull(), // "ssl_monitor", "health_collector", "webhook"
    acknowledged: boolean("acknowledged").default(false).notNull(),
    acknowledgedBy: uuid("acknowledged_by").references(() => users.id),
    acknowledgedAt: timestamp("acknowledged_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_alert_node").on(table.nodeId),
    index("idx_alert_severity").on(table.severity),
    index("idx_alert_ack").on(table.acknowledged),
  ]
);

// ============================================================
// AUDIT LOG (security + compliance)
// ============================================================

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    action: auditActionEnum("action").notNull(),
    resource: varchar("resource", { length: 100 }).notNull(), // "project", "node", "task"
    resourceId: uuid("resource_id"),
    details: jsonb("details"), // { before: {...}, after: {...} }
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_audit_user").on(table.userId),
    index("idx_audit_action").on(table.action),
    index("idx_audit_resource").on(table.resource, table.resourceId),
    index("idx_audit_created").on(table.createdAt),
  ]
);
