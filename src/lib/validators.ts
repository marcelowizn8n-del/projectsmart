import { z } from "zod";

export const createNodeSchema = z.object({
  name: z.string().min(1).max(255),
  host: z.string().min(1).max(255),
  sshPort: z.number().int().min(1).max(65535).default(22),
  sshUser: z.string().min(1).max(100).default("root"),
  sshKeyType: z.enum(["ed25519", "rsa4096"]).default("ed25519"),
  sshPrivateKeyPath: z.string().min(1),
  provider: z.string().max(100).optional(),
  region: z.string().max(100).optional(),
});

export const updateNodeSchema = createNodeSchema.partial();

export const containerActionSchema = z.object({
  action: z.enum(["start", "stop", "restart"]),
});

export const uuidParam = z.string().uuid();
