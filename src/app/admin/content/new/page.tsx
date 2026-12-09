import type { Metadata } from "next";
import { AdminContentEditor } from "@/components/admin-content-editor";

export const metadata: Metadata = {
  title: "New Content Item",
};

export default function AdminNewContentPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-10">
      <AdminContentEditor
        initial={{
          title: "",
          slug: "",
          summary: "",
          body: "## Executive thesis\n\nWrite your research dossier here.",
          type: "report",
          topic: "Energy Grids",
          cover_path: null,
          is_free: false,
          status: "draft",
          published_at: null,
          offset_premium_days: 0,
          offset_gold_days: 7,
          offset_basic_days: 30,
          media: [],
        }}
      />
    </div>
  );
}
