import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatUtcDate } from "@/lib/domain/access";

export const metadata: Metadata = {
  title: "Admin Webhooks",
};

export default async function AdminWebhooksPage() {
  const supabase = await createClient();

  const { data: events } = await supabase
    .from("billing_events")
    .select(
      "id, provider, event_id, type, occurred_at, payload_hash, status, error, processed_at"
    )
    .order("processed_at", { ascending: false })
    .limit(100);

  const rows = events ?? [];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-4xl font-medium tracking-tight text-foreground">
          Billing webhook log
        </h1>
        <p className="text-base text-muted-foreground">
          Idempotent audit log of every verified webhook received at{" "}
          <code className="rounded bg-secondary px-1.5 py-0.5 text-xs">
            POST /api/billing/webhook
          </code>
          .
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Event type</TableHead>
              <TableHead>Event ID</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Occurred</TableHead>
              <TableHead>Processed</TableHead>
              <TableHead>Error</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-12 text-center text-muted-foreground"
                >
                  No webhook events received yet. Complete a sandbox checkout or
                  trigger a Polar webhook to see live audit rows here.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.type}</TableCell>
                  <TableCell className="max-w-[180px] truncate font-mono text-xs text-muted-foreground">
                    {row.event_id}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        row.status === "processed"
                          ? "default"
                          : row.status === "failed"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {row.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="tabular-nums text-xs text-muted-foreground">
                    {formatUtcDate(new Date(row.occurred_at))}
                  </TableCell>
                  <TableCell className="tabular-nums text-xs text-muted-foreground">
                    {formatUtcDate(new Date(row.processed_at))}
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-xs text-destructive">
                    {row.error ?? "—"}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
