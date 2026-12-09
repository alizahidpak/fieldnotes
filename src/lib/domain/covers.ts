export interface EditorialCover {
  path: string;
  label: string;
  topic: string;
  alt: string;
}

export const HERO_COVER_PATH = "/covers/hero-atrium.jpg";

export const EDITORIAL_COVERS: readonly EditorialCover[] = [
  {
    path: "/covers/energy-grids.jpg",
    label: "Transmission substation",
    topic: "Energy Grids",
    alt: "High-voltage electrical transmission substation towers emerging through Nordic mist",
  },
  {
    path: "/covers/ai-infrastructure.jpg",
    label: "Liquid-cooled compute hall",
    topic: "AI Infrastructure",
    alt: "Stainless steel liquid cooling manifolds inside an obsidian AI compute hall",
  },
  {
    path: "/covers/semiconductors.jpg",
    label: "Silicon wafer cleanroom",
    topic: "Semiconductors",
    alt: "Macro view of an uncut 300mm silicon wafer on anodized aluminum",
  },
  {
    path: "/covers/maritime-logistics.jpg",
    label: "Deep-water container cranes",
    topic: "Maritime Logistics",
    alt: "Automated container terminal ship-to-shore cranes over dark slate water",
  },
  {
    path: "/covers/biotech-capital.jpg",
    label: "Bioreactor glass studio",
    topic: "Biotech Capital",
    alt: "Precision borosilicate laboratory glass bioreactors on dark basalt",
  },
  {
    path: "/covers/sovereign-debt.jpg",
    label: "Central banking colonnade",
    topic: "Sovereign Debt",
    alt: "Monumental travertine colonnades and bronze doors in a European financial hall",
  },
  {
    path: "/covers/research-ops.jpg",
    label: "Archival research desk",
    topic: "Research Operations",
    alt: "Linen-bound research dossiers and brass calipers on dark slate",
  },
] as const;

const TOPIC_TO_COVER = new Map<string, EditorialCover>(
  EDITORIAL_COVERS.map((cover) => [cover.topic.toLowerCase(), cover])
);

export function resolveCoverForItem(
  coverPath: string | null | undefined,
  topic: string | null | undefined
): { src: string; alt: string } {
  if (coverPath && coverPath.startsWith("/")) {
    const match = EDITORIAL_COVERS.find((c) => c.path === coverPath);
    return {
      src: coverPath,
      alt: match?.alt ?? `${topic ?? "Fieldnotes"} research cover`,
    };
  }

  const byTopic = topic ? TOPIC_TO_COVER.get(topic.toLowerCase()) : undefined;
  if (byTopic) {
    return { src: byTopic.path, alt: byTopic.alt };
  }

  return {
    src: "/covers/research-ops.jpg",
    alt: "Fieldnotes research briefing cover",
  };
}
