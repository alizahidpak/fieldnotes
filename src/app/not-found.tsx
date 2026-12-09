import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-6 px-6 py-20 text-center">
      <h1 className="font-heading text-5xl font-medium text-foreground">
        Page not found
      </h1>
      <p className="text-base text-muted-foreground">
        The research dossier or page you requested does not exist, or it is not
        published yet.
      </p>
      <Button render={<Link href="/library" />} nativeButton={false}>
        <ArrowLeft data-icon="inline-start" />
        <span>Return to research library</span>
      </Button>
    </div>
  );
}
