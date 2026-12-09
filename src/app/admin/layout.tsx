import { Suspense } from "react";
import { AdminNav } from "@/components/admin-nav";
import { requireAdmin } from "@/lib/auth/session";
import { Skeleton } from "@/components/ui/skeleton";

async function AdminGate({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <>{children}</>;
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col">
      <Suspense fallback={<div className="h-12 border-b border-border bg-card/60" />}>
        <AdminNav />
      </Suspense>
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl px-6 py-12">
            <Skeleton className="h-96 w-full" />
          </div>
        }
      >
        <AdminGate>{children}</AdminGate>
      </Suspense>
    </div>
  );
}
