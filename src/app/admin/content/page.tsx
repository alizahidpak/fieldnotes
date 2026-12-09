import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/session";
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
import { Skeleton } from "@/components/ui/skeleton";
import { formatUtcDate } from "@/lib/domain/access";

export const metadata: Metadata = {
  title: "Admin Content",
};

async function AdminContentTable() {
  await requireAdmin();
  const supabase = await createClient();

  const { data: items } = await supabase
    .from("content_items")
    .select(
      "id, slug, title, type, topic, is_free, status, published_at, offset_premium_days, offset_gold_days, offset_basic_days"
    )
    .order("updated_at", { ascending: false });

  const rows = items ?? [];

  return (
    <div className="rounded-md border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Title</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Topic</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Offsets (P/G/B)</TableHead>
            <TableHead>Published</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={6}
                className="py-10 text-center text-muted-foreground"
              >
                No content items seeded yet.
              </TableCell>
            </TableRow>
          ) : (
            rows.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">{item.title}</TableCell>
                <TableCell className="capitalize">{item.type}</TableCell>
                <TableCell>{item.topic}</TableCell>
                <TableCell>
                  <Badge
                    variant={
                      item.status === "published" ? "default" : "secondary"
                    }
                  >
                    {item.status}
                  </Badge>
                </TableCell>
                <TableCell className="tabular-nums text-muted-foreground">
                  {item.is_free
                    ? "Free"
                    : `+${item.offset_premium_days}d / +${item.offset_gold_days}d / +${item.offset_basic_days}d`}
                </TableCell>
                <TableCell className="tabular-nums text-muted-foreground">
                  {item.published_at
                    ? formatUtcDate(new Date(item.published_at))
                    : "Unpublished"}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}

export default function AdminContentPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-medium tracking-tight text-foreground">
          Editorial content
        </h1>
        <p className="text-base text-muted-foreground">
          Manage Fieldnotes reports, videos, briefs, and per-tier release
          offsets.
        </p>
      </div>

      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <AdminContentTable />
      </Suspense>
    </div>
  );
}
