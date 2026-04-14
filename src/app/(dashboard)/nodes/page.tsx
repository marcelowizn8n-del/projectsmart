import { db } from "@/lib/db";
import { vpsNodes } from "../../../../drizzle/schema";
import { desc } from "drizzle-orm";
import { NodeCard } from "@/components/nodes/node-card";
import { Plus, Server } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function NodesPage() {
  const nodes = await db.query.vpsNodes.findMany({
    orderBy: [desc(vpsNodes.createdAt)],
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">VPS Nodes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitore e gerencie seus servidores remotos
          </p>
        </div>
        <button className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          <Plus className="h-4 w-4" />
          Adicionar Node
        </button>
      </div>

      {nodes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-16">
          <Server className="h-12 w-12 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-medium text-foreground">
            Nenhum node cadastrado
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Adicione seu primeiro servidor VPS para comecar
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {nodes.map((node) => (
            <NodeCard key={node.id} node={node} />
          ))}
        </div>
      )}
    </div>
  );
}
