import "dotenv/config";
import { config as loadEnv } from "dotenv";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "../src/lib/auth/demo";
import { MS_PER_DAY } from "../src/lib/domain/access";

loadEnv({ path: path.resolve(process.cwd(), ".env.local"), override: true });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local"
  );
  process.exit(1);
}

const admin = createClient<Database>(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

interface SeedContentSpec {
  slug: string;
  title: string;
  summary: string;
  body: string;
  type: "report" | "video" | "brief";
  topic: string;
  isFree: boolean;
  status: "draft" | "published" | "archived";
  daysAgo: number | null;
  offsetPremiumDays?: number;
  offsetGoldDays?: number;
  offsetBasicDays?: number;
}

function makeReportBody(
  heading: string,
  thesis: string,
  metrics: string[],
  implications: string
): string {
  return [
    `## Executive thesis`,
    ``,
    thesis,
    ``,
    `## Key empirical findings`,
    ``,
    ...metrics.map((m) => `- ${m}`),
    ``,
    `## Desk implications: ${heading}`,
    ``,
    implications,
    ``,
    `## Methodology note`,
    ``,
    `Compiled by the Fieldnotes analyst desk from primary filings, regional operator interviews, and customs manifests verified through the current release window.`,
  ].join("\n");
}

const SEED_ITEMS: SeedContentSpec[] = [
  // --- FREE ITEMS (4) visible to everyone including anonymous visitors ---
  {
    slug: "fieldnotes-methodology-release-windows",
    title: "How Fieldnotes prices research timeliness without degrading archive depth",
    summary:
      "An open note explaining our staggered release model, empirical verification standards, and why every report enters the full archive on a transparent clock.",
    body: makeReportBody(
      "Research release architecture",
      "Information half-life varies sharply by role. Institutional allocation desks need day-zero signals; strategic planners benefit just as much from the complete empirical archive thirty days later.",
      [
        "Premium members receive every report, brief, and analyst walkthrough at publish time (+0 days).",
        "Gold members unlock early-window access seven days after publication (+7 days).",
        "Basic members gain full access to the permanent archive thirty days after publication (+30 days).",
      ],
      "This model keeps the entire research desk subscriber-funded with zero sponsored placements, while enforcing every window inside PostgreSQL Row Level Security rather than browser-only paywalls."
    ),
    type: "brief",
    topic: "Research Operations",
    isFree: true,
    status: "published",
    daysAgo: 45,
  },
  {
    slug: "global-grid-interconnection-primer",
    title: "Grid interconnection queues: a 2026 field primer",
    summary:
      "A free baseline reference mapping transmission approval bottlenecks across PJM, ERCOT, and Continental Europe.",
    body: makeReportBody(
      "Interconnection fundamentals",
      "Transmission queue duration has overtaken equipment cost as the binding constraint on utility-scale generation deployment across OECD grids.",
      [
        "Median interconnection study duration reached 46 months in PJM and 34 months across Northern Europe.",
        "Battery co-location shortens net queue friction by 28% when paired with existing thermal retirements.",
        "High-voltage transformer lead times remain elevated at 110 to 135 weeks for 345kV units.",
      ],
      "Operators with pre-cleared brownfield substations hold a multi-year timing advantage over greenfield developers regardless of module price deflation."
    ),
    type: "report",
    topic: "Energy Grids",
    isFree: true,
    status: "published",
    daysAgo: 18,
  },
  {
    slug: "maritime-chokepoints-open-briefing",
    title: "Red Sea and Panama routing elasticities: open video briefing",
    summary:
      "A 9-minute analyst walkthrough showing how liner alliances adjusted vessel speed and bunker burn during dual-canal disruption.",
    body: makeReportBody(
      "Liner elasticity",
      "Container networks absorbed longer Cape routings faster than consensus models predicted by re-activating slow-steaming margins and cascading 14,000 TEU hulls.",
      [
        "Average transit distance per TEU rose 9.4% year-over-year across Asia-Europe lanes.",
        "Effective fleet capacity tightened by 6.1%, offsetting half of the 2025-2026 newbuild delivery wave.",
        "Spot-to-contract rate spreads normalized within two quarters on transpacific corridors.",
      ],
      "Watch the attached analyst deck and private stream notes for route-level sensitivity tables."
    ),
    type: "video",
    topic: "Maritime Logistics",
    isFree: true,
    status: "published",
    daysAgo: 5,
  },
  {
    slug: "packaging-yields-free-glossary",
    title: "Advanced semiconductor packaging terms every non-engineer needs",
    summary:
      "Plain-language reference covering CoWoS, hybrid bonding, glass substrates, and HBM stack yield economics.",
    body: makeReportBody(
      "Packaging economics",
      "As front-end transistor scaling slows on a cost-per-area basis, system throughput gains increasingly come from 2.5D interposers and vertical memory stacking.",
      [
        "CoWoS-L interposer capacity expanded 115% over the past twelve months across Taiwan and Japan.",
        "HBM4 base-die customization shifts value capture toward logic foundries.",
        "Glass core substrates target commercial hyperscale qualification in late 2027.",
      ],
      "Use this glossary alongside our quarterly wafer-start trackers in the Semiconductor Supply desk."
    ),
    type: "brief",
    topic: "Semiconductors",
    isFree: true,
    status: "published",
    daysAgo: 62,
  },

  // --- PREMIUM-ONLY TODAY (6 items published 1-5 days ago, +0 / +7 / +30) ---
  {
    slug: "substation-transformer-backlog-q4",
    title: "High-voltage transformer backlogs and regional utility capex shifts",
    summary:
      "Primary survey of 38 transmission planners detailing lead times, grain-oriented electrical steel bottlenecks, and 2027 capex reallocations.",
    body: makeReportBody(
      "Transformer supply chain",
      "Grain-oriented electrical steel (GOES) capacity additions in South Korea and Europe will not relieve North American large power transformer bottlenecks before mid-2028.",
      [
        "Average quoted delivery for 500kV autotransformers climbed from 124 weeks to 142 weeks.",
        "Seven regional utilities now pre-purchase standardized frame ratings three years ahead of site permitting.",
        "Hyperscale data center campuses account for 31% of incremental substation order intake.",
      ],
      "Domestic winding capacity and refurbishment specialists retain strong pricing power through the 2027-2028 procurement cycle."
    ),
    type: "report",
    topic: "Energy Grids",
    isFree: false,
    status: "published",
    daysAgo: 1,
  },
  {
    slug: "inference-cluster-power-density-video",
    title: "Liquid-cooled rack density at 130kW: field walkthrough from Frankfurt",
    summary:
      "On-site analyst walkthrough examining coolant distribution units, chiller redundancy, and municipal heat-reuse mandates in Tier-1 colocation halls.",
    body: makeReportBody(
      "Direct-to-chip colocation retrofits",
      "Air-cooled colocation facilities built before 2022 face structural capex hurdles when retrofitting above 45kW per rack due to floor loading and chilled-water loop ceilings.",
      [
        "Direct-to-chip liquid loops cut facility PUE from 1.38 to 1.14 under continuous 85% utilization.",
        "Municipal district-heating hookups in Frankfurt and Stockholm shorten permit reviews by 5 to 8 months.",
        "Coolant distribution unit maintenance intervals now dictate hall staffing ratios.",
      ],
      "Purpose-built liquid campuses command a 22% lease premium per megawatt over air-retrofit space."
    ),
    type: "video",
    topic: "AI Infrastructure",
    isFree: false,
    status: "published",
    daysAgo: 2,
  },
  {
    slug: "hbm-packaging-yield-tracker",
    title: "HBM4 stack yield dispersion across leading memory fabs",
    summary:
      "Channel checks from bonding-tool suppliers showing where thermal compression yields diverge between 12-high and 16-high memory stacks.",
    body: makeReportBody(
      "Memory stack yields",
      "Yield dispersion at 16-high HBM stacks remains wider than public guidance suggests, creating a tight allocation window for frontier training clusters in H1.",
      [
        "12-high mass-production yields stabilized above 78% at the leading supplier.",
        "Fluxless hybrid bonding adoption pulls forward inspection tool demand by two quarters.",
        "Known-good-die test time adds 14% to back-end cycle duration per wafer equivalent.",
      ],
      "Test and metrology vendors capture disproportionate margin upside as stack heights expand."
    ),
    type: "report",
    topic: "Semiconductors",
    isFree: false,
    status: "published",
    daysAgo: 3,
  },
  {
    slug: "european-sovereign-refinancing-wall",
    title: "Eurozone sovereign auction bid-to-cover pressure in Q1",
    summary:
      "Short desk brief tracking dealer inventory absorption as quantitative tightening collides with heavy defense and grid-bond issuance.",
    body: makeReportBody(
      "Sovereign duration absorption",
      "Primary dealer balance sheets are absorbing longer-dated European sovereign issuance at wider asset-swap spreads as pension demand rotates toward 10-year tenors.",
      [
        "Net sovereign supply adjusted for ECB runoff rises 18% over the next two quarters.",
        "30-year bid-to-cover ratios slipped from 1.72x to 1.48x across core issuers.",
        "Foreign central bank participation remains anchored inside the 2-to-5-year belly.",
      ],
      "Curve steepening pressures remain structural whenever fiscal calendars cluster around quarter-end."
    ),
    type: "brief",
    topic: "Sovereign Debt",
    isFree: false,
    status: "published",
    daysAgo: 4,
  },
  {
    slug: "port-automation-labor-economics",
    title: "Semi-automated container terminals vs. fully autonomous yards",
    summary:
      "Comparative throughput audit across Rotterdam, Antwerp, and Long Beach comparing crane moves per hour against capex payback.",
    body: makeReportBody(
      "Terminal automation ROI",
      "Remote-operated ship-to-shore cranes paired with automated stacking yards beat fully autonomous greenfield builds on 5-year IRR in three of four ports audited.",
      [
        "Peak berth productivity averaged 34.2 gross moves per hour on hybrid yards versus 29.8 on fully autonomous lanes.",
        "Exception handling during irregular stowage accounts for 61% of autonomous crane downtime.",
        "Retrofit capex for optical character recognition gates pays back in under 19 months.",
      ],
      "Port operators are shifting budgets toward yard orchestration software and selective crane retrofits."
    ),
    type: "report",
    topic: "Maritime Logistics",
    isFree: false,
    status: "published",
    daysAgo: 5,
  },
  {
    slug: "biotech-phase2-licensing-multiples",
    title: "Phase 2 oncology and immunology upfront multiples: weekly tape",
    summary:
      "Deal-by-deal tracker of pharma business-development upfronts, milestone structures, and regional opt-in clauses.",
    body: makeReportBody(
      "Clinical licensing pricing",
      "Large-cap pharma buyers continue paying premium upfront cash for de-risked Phase 2 immunology assets while pushing oncology risk into back-ended clinical milestones.",
      [
        "Median upfront cash for Phase 2 immunology transactions reached $340M across the trailing twelve deals.",
        "China-originated bispecific antibodies represented 38% of cross-border licensing volume.",
        "Co-development cost sharing replaced pure royalty deals in half of US-EU partnerships.",
      ],
      "Biotechs with clean biomarker stratification maintain leverage even in selective equity markets."
    ),
    type: "brief",
    topic: "Biotech Capital",
    isFree: false,
    status: "published",
    daysAgo: 2,
    offsetPremiumDays: 0,
    offsetGoldDays: 5,
    offsetBasicDays: 21,
  },

  // --- GOLD + PREMIUM TODAY (6 items published 9-24 days ago, Basic still locked!) ---
  {
    slug: "custom-silicon-tco-benchmark",
    title: "Merchant GPUs vs. hyperscale ASICs: 36-month inference TCO",
    summary:
      "Granular workload model comparing utilization curves, compiler engineering overhead, and stranded-silicon depreciation across three cloud architectures.",
    body: makeReportBody(
      "Inference total cost of ownership",
      "Custom inference ASICs deliver 24% to 35% lower cost per million tokens only when sustained cluster utilization exceeds 62% and model architectures stay stable for at least 18 months.",
      [
        "Software compiler teams add $18M to $35M annually in fixed opex per custom silicon generation.",
        "Merchant accelerators retain superior resale and multi-tenant fungibility during rapid architecture turnover.",
        "Memory bandwidth per dollar remains the primary bottleneck for long-context decoding.",
      ],
      "Mid-tier AI labs achieve lower total spend by combining reserved merchant clusters with targeted quantization rather than committing to proprietary silicon."
    ),
    type: "report",
    topic: "AI Infrastructure",
    isFree: false,
    status: "published",
    daysAgo: 10,
  },
  {
    slug: "nordic-hydro-reservoir-dispatch",
    title: "Nordic hydro reservoirs and Continental Europe negative-price hours",
    summary:
      "Quantitative review of cable congestion between NO2, DE-LU, and GB interconnects as solar curtailment spreads north.",
    body: makeReportBody(
      "Cross-border dispatch arbitrage",
      "Record midday solar surpluses in Germany have turned Nordic hydro flexibility into the marginal stabilizer for Northern European intraday power markets.",
      [
        "DE-LU logged 418 negative-price hours over the trailing twelve months, up 52% year-over-year.",
        "Pumped-storage and reservoir operators captured a 19 EUR/MWh average intraday spread.",
        "Interconnector congestion rents reached their second-highest annual total on record.",
      ],
      "Flexible industrial loads and two-hour battery fleets positioned near northern interconnect nodes earn the steadiest merchant margins."
    ),
    type: "report",
    topic: "Energy Grids",
    isFree: false,
    status: "published",
    daysAgo: 12,
  },
  {
    slug: "wafer-fab-water-recycling-video",
    title: "Closed-loop ultrapure water in arid wafer fabs: analyst video",
    summary:
      "Visual breakdown of Arizona and Kumamoto fab reclamation plants, brine concentration costs, and local municipal allocation agreements.",
    body: makeReportBody(
      "Semiconductor water intensity",
      "Leading-edge logic fabs now recycle up to 85% of process water internally, shifting the binding constraint from raw municipal intake to zero-liquid-discharge energy cost.",
      [
        "Ultrapure water reclamation adds roughly $14 to $22 per 300mm wafer processed.",
        "On-site membrane bioreactors cut municipal draw by 4.2 million gallons per day at full ramp.",
        "Chemical separation for copper CMP slurries remains the costliest reclamation stage.",
      ],
      "Industrial water-treatment engineering firms enjoy recurring multi-decade operating contracts once a fab reaches volume ramp."
    ),
    type: "video",
    topic: "Semiconductors",
    isFree: false,
    status: "published",
    daysAgo: 15,
  },
  {
    slug: "lng-carrier-orderbook-glut",
    title: "LNG carrier charter rates ahead of the 2027 liquefaction wave",
    summary:
      "Fleet utilization forecast pairing shipyard delivery schedules against delayed North American and Qatari export trains.",
    body: makeReportBody(
      "LNG shipping cycle",
      "Slippage in US Gulf Coast liquefaction commissioning has created a temporary 14-month tonnage overhang that is retiring steam-turbine vessels ahead of schedule.",
      [
        "Two-stroke modern carriers trade at a 48% day-rate premium over legacy TFDE tonnage.",
        "Twenty-two steam-turbine carriers were laid up or scrapped over the past nine months.",
        "Long-term project charters remain insulated at $78,000 to $86,000 per day.",
      ],
      "Fleet bifurcation favors owners with sub-5-year ME-GI and X-DF vessels while legacy steam fleets face permanent obsolescence."
    ),
    type: "brief",
    topic: "Maritime Logistics",
    isFree: false,
    status: "published",
    daysAgo: 17,
  },
  {
    slug: "glp1-oral-manufacturing-capacity",
    title: "Small-molecule oral GLP-1 synthesis capacity and API bottlenecks",
    summary:
      "Supply-chain check across European and Indian CDMO plants scaling oral peptide and non-peptide obesity candidates.",
    body: makeReportBody(
      "Metabolic API scaling",
      "Transitioning from injectable pens to high-dose oral formulations removes cold-chain friction but multiplies active pharmaceutical ingredient volume per patient by 15x to 40x.",
      [
        "Solid-phase peptide synthesis reactor space is fully booked through late 2027 at Tier-1 CDMOs.",
        "Small-molecule non-peptide candidates cut cost-of-goods per patient-year by roughly 70%.",
        "Fill-finish sterile constraints ease first as multi-dose pen lines come online in Ireland and North Carolina.",
      ],
      "Non-peptide oral developers with clean liver-safety profiles hold a structural manufacturing advantage in primary-care markets."
    ),
    type: "report",
    topic: "Biotech Capital",
    isFree: false,
    status: "published",
    daysAgo: 20,
  },
  {
    slug: "japan-jgb-insurer-repatriation",
    title: "Japanese life insurers and hedged foreign-bond repatriation flows",
    summary:
      "Balance-sheet audit of major Tokyo lifers comparing domestic 30-year JGB yields against FX-hedged US Treasuries and French OATs.",
    body: makeReportBody(
      "Cross-border duration repatriation",
      "Positive domestic super-long yields allow Japanese life insurers to match liability duration at home for the first time in a decade without absorbing elevated FX hedging costs.",
      [
        "30-year JGB yields exceed FX-hedged 10-year US Treasuries by more than 140 basis points.",
        "Hedged foreign bond holdings declined 11% across the top five lifers over the past two reporting halves.",
        "Unhedged allocations remain sticky where insurers view yen weakness as a portfolio hedge.",
      ],
      "Gradual repatriation acts as a persistent headwind for core European semi-sovereign spreads."
    ),
    type: "brief",
    topic: "Sovereign Debt",
    isFree: false,
    status: "published",
    daysAgo: 24,
  },

  // --- BASIC + GOLD + PREMIUM TODAY (6 items published 35-85 days ago) ---
  {
    slug: "enterprise-rag-latency-audit",
    title: "Production retrieval architectures: latency and citation accuracy across 14 deployments",
    summary:
      "Empirical benchmark of hybrid BM25 + dense vector pipelines, reranker budgets, and document-chunking failure modes in regulated enterprises.",
    body: makeReportBody(
      "Enterprise retrieval reliability",
      "Hybrid lexical-plus-dense retrieval paired with a compact cross-encoder reranker outperformed pure embedding pipelines on citation faithfulness in 13 of 14 production audits.",
      [
        "Median end-to-end retrieval plus rerank latency settled at 215ms on 10M-chunk corpora.",
        "Table-aware PDF parsing lifted factual accuracy by 19 percentage points on financial filings.",
        "Permission-aware metadata filtering before vector search prevented cross-tenant leakage in every audited deployment.",
      ],
      "Engineering teams see higher ROI from clean ingestion, access-control filtering, and evaluation harnesses than from swapping base embedding models."
    ),
    type: "report",
    topic: "AI Infrastructure",
    isFree: false,
    status: "published",
    daysAgo: 35,
  },
  {
    slug: "battery-storage-ancillary-saturation",
    title: "When ancillary service revenues saturate: lessons from ERCOT and GB batteries",
    summary:
      "Archive case study tracking how grid-scale batteries transition from frequency-response windfalls to two-cycle energy arbitrage.",
    body: makeReportBody(
      "Storage revenue stacking",
      "Frequency-regulation markets saturate once installed battery megawatts exceed roughly 4% of peak system load, shifting long-run returns to energy arbitrage and capacity payments.",
      [
        "ERCOT ancillary revenue share fell from 78% of battery income to 31% inside twenty-four months.",
        "Four-hour lithium iron phosphate systems outperformed one-hour assets by 26% on annualized net margin.",
        "Algorithmic bidding accuracy accounted for a 14% spread between top-quartile and median operators.",
      ],
      "New project underwriting should model energy arbitrage as the primary revenue pillar from year two onward."
    ),
    type: "report",
    topic: "Energy Grids",
    isFree: false,
    status: "published",
    daysAgo: 42,
  },
  {
    slug: "lithography-pellicle-throughput-video",
    title: "High-NA EUV pellicles and wafer throughput: archive video briefing",
    summary:
      "Technical walkthrough of carbon-nanotube pellicle transmission losses and source-power scaling at sub-2nm logic nodes.",
    body: makeReportBody(
      "High-NA lithography economics",
      "Carbon-nanotube pellicles achieve over 92% EUV transmission while surviving 600W source power, removing one of the key defectivity blockers for High-NA production layers.",
      [
        "Single-exposure High-NA replaces triple-patterning steps on critical metal pitches.",
        "Field stitching throughput penalties shrink below 6% with updated stage-control firmware.",
        "Mask-shop inspection capital requirements double relative to low-NA toolsets.",
      ],
      "Full adoption concentrates first in leading-edge mobile and AI accelerator metal layers before broader DRAM rollout."
    ),
    type: "video",
    topic: "Semiconductors",
    isFree: false,
    status: "published",
    daysAgo: 50,
  },
  {
    slug: "nearshoring-rail-border-congestion",
    title: "Laredo and Monterrey cross-border rail dwell times: annual audit",
    summary:
      "Freight telemetry study measuring customs inspection queues, double-stack siding investments, and auto-parts inventory buffers.",
    body: makeReportBody(
      "North American cross-border freight",
      "New secondary rail bridges and pre-cleared customs corridors trimmed average southbound dwell times by 17%, though drayage chassis availability remains tight at quarter-end.",
      [
        "Cross-border rail volume grew 8.6% year-over-year across automotive and electrical assembly categories.",
        "Nearshore suppliers now hold 11 days of safety stock on the US side of the border, down from 16 days.",
        "Industrial park power availability in Nuevo Leon lags warehouse construction by 9 to 14 months.",
      ],
      "Site selection in northern Mexico increasingly hinges on secured substation capacity rather than land cost."
    ),
    type: "brief",
    topic: "Maritime Logistics",
    isFree: false,
    status: "published",
    daysAgo: 58,
  },
  {
    slug: "adc-linker-chemistry-patent-cliff",
    title: "Antibody-drug conjugate linker patents and next-generation payload shifts",
    summary:
      "Intellectual property and clinical readout map across topoisomerase inhibitors, dual-payload ADCs, and bystander-effect engineering.",
    body: makeReportBody(
      "ADC competitive landscape",
      "Payload diversification beyond DXd and MMAE is accelerating as developers seek cleaner interstitial lung disease profiles in earlier lines of therapy.",
      [
        "Forty-four novel linker-payload combinations entered Phase 1 trials over the past twelve months.",
        "Site-specific conjugation lowered off-target neutropenia rates across three head-to-head readouts.",
        "Manufacturing batch yields for dual-payload constructs remain 20% to 30% below single-payload benchmarks.",
      ],
      "Differentiation now depends on therapeutic index in combination with checkpoint inhibitors rather than target novelty alone."
    ),
    type: "report",
    topic: "Biotech Capital",
    isFree: false,
    status: "published",
    daysAgo: 70,
  },
  {
    slug: "em-local-currency-reserve-buffers",
    title: "Emerging-market central bank reserve adequacy under strong-dollar regimes",
    summary:
      "Cross-country stress test of FX reserve coverage, local-currency bond ownership, and fiscal primary balances across 12 emerging markets.",
    body: makeReportBody(
      "EM sovereign resilience",
      "Credible inflation targeting and deeper domestic pension demand have decoupled local-currency sovereign curves in Brazil, Mexico, and Indonesia from historical external funding shocks.",
      [
        "Foreign ownership of EM local-currency debt sits near 10-year lows, dampening sudden-stop volatility.",
        "Real policy rates remain 250 to 450 basis points above headline inflation across major Latin American issuers.",
        "Short-term external debt coverage exceeds 1.8x IMF adequacy thresholds in nine of twelve tracked sovereigns.",
      ],
      "Idiosyncratic fiscal credibility now drives dispersion more than global dollar liquidity alone."
    ),
    type: "brief",
    topic: "Sovereign Debt",
    isFree: false,
    status: "published",
    daysAgo: 84,
  },

  // --- DRAFT & ARCHIVED ITEMS (2) for admin workflow + RLS enforcement proof ---
  {
    slug: "upcoming-draft-nuclear-smr-financing",
    title: "Small modular reactor project finance structures (editorial draft)",
    summary:
      "Work-in-progress research draft analyzing sovereign loan guarantees and industrial off-take agreements for first-of-a-kind SMR builds.",
    body: makeReportBody(
      "Confidential editorial draft",
      "DRAFT CONTENT — This body must never be readable by anonymous, Basic, Gold, or Premium users while status is draft.",
      [
        "Internal analyst notes under peer review.",
        "Preliminary project-finance model pending utility verification.",
      ],
      "Only editorial admins can view this draft before publication."
    ),
    type: "report",
    topic: "Energy Grids",
    isFree: false,
    status: "draft",
    daysAgo: null,
  },
  {
    slug: "archived-2024-cobalt-supply-note",
    title: "Legacy 2024 cobalt refining outlook (archived)",
    summary:
      "Superseded briefing archived after LFP chemistry adoption overtook nickel-cobalt cathodes in stationary and mass-market EVs.",
    body: makeReportBody(
      "Archived report",
      "ARCHIVED CONTENT — This body must not be accessible to non-admin users once archived.",
      [
        "Historical figures superseded by our 2026 cathode chemistry tracker.",
      ],
      "Retained in admin records for editorial audit only."
    ),
    type: "brief",
    topic: "Energy Grids",
    isFree: true,
    status: "archived",
    daysAgo: 400,
  },
];

async function ensureDemoUser(account: (typeof DEMO_ACCOUNTS)[number]) {
  const { data: existingList, error: listErr } =
    await admin.auth.admin.listUsers({ page: 1, perPage: 200 });

  if (listErr) {
    throw listErr;
  }

  let user = existingList.users.find(
    (u) => u.email?.toLowerCase() === account.email.toLowerCase()
  );

  if (!user) {
    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email: account.email,
        password: DEMO_PASSWORD,
        email_confirm: true,
        user_metadata: { display_name: account.displayName },
      });
    if (createErr || !created.user) {
      throw createErr ?? new Error(`Failed creating ${account.email}`);
    }
    user = created.user;
    console.log(`Created demo auth user: ${account.email}`);
  } else {
    const { error: updateErr } = await admin.auth.admin.updateUserById(
      user.id,
      {
        password: DEMO_PASSWORD,
        email_confirm: true,
        user_metadata: { display_name: account.displayName },
      }
    );
    if (updateErr) {
      throw updateErr;
    }
    console.log(`Updated demo auth user: ${account.email}`);
  }

  const { error: profileErr } = await admin.from("profiles").upsert(
    {
      id: user.id,
      email: account.email,
      display_name: account.displayName,
      role: account.role,
    },
    { onConflict: "id" }
  );
  if (profileErr) {
    throw profileErr;
  }

  const now = new Date();
  const nextPeriodEnd = new Date(now.getTime() + 30 * MS_PER_DAY).toISOString();

  const { error: subErr } = await admin.from("subscriptions").upsert(
    {
      user_id: user.id,
      provider: "seeded",
      provider_customer_id: `seeded_cus_${account.key}`,
      provider_subscription_id: `seeded_sub_${account.key}`,
      tier: account.tier,
      status: "active",
      current_period_end: nextPeriodEnd,
      ends_at: null,
      past_due_since: null,
      last_event_at: now.toISOString(),
      updated_at: now.toISOString(),
    },
    { onConflict: "user_id" }
  );
  if (subErr) {
    throw subErr;
  }

  return user.id;
}

async function seedContent(adminUserId: string) {
  const nowMs = Date.now();
  let seededCount = 0;

  for (const item of SEED_ITEMS) {
    const publishedAt =
      item.daysAgo === null
        ? null
        : new Date(nowMs - item.daysAgo * MS_PER_DAY).toISOString();

    const { data: upserted, error: itemErr } = await admin
      .from("content_items")
      .upsert(
        {
          slug: item.slug,
          title: item.title,
          summary: item.summary,
          type: item.type,
          topic: item.topic,
          cover_path: null,
          is_free: item.isFree,
          status: item.status,
          published_at: publishedAt,
          offset_premium_days: item.offsetPremiumDays ?? 0,
          offset_gold_days: item.offsetGoldDays ?? 7,
          offset_basic_days: item.offsetBasicDays ?? 30,
          is_seeded: true,
          created_by: adminUserId,
          updated_at: new Date(nowMs).toISOString(),
        },
        { onConflict: "slug" }
      )
      .select("id")
      .single();

    if (itemErr || !upserted) {
      throw itemErr ?? new Error(`Failed upserting ${item.slug}`);
    }

    const { error: bodyErr } = await admin.from("content_bodies").upsert(
      {
        content_id: upserted.id,
        body: item.body,
        updated_at: new Date(nowMs).toISOString(),
      },
      { onConflict: "content_id" }
    );

    if (bodyErr) {
      throw bodyErr;
    }

    seededCount += 1;
  }

  console.log(`Seeded ${seededCount} content items and bodies.`);
}

function createSamplePdfBuffer(title: string, subtitle: string): Buffer {
  const escapePdf = (text: string) =>
    text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

  const stream = [
    "BT",
    "/F1 18 Tf",
    "56 730 Td",
    `(${escapePdf("FIELDNOTES RESEARCH DOSSIER")}) Tj`,
    "/F1 14 Tf",
    "0 -34 Td",
    `(${escapePdf(title.slice(0, 74))}) Tj`,
    "/F1 11 Tf",
    "0 -28 Td",
    `(${escapePdf(subtitle.slice(0, 92))}) Tj`,
    "0 -26 Td",
    `(${escapePdf("Served from private Supabase Storage via 60-second signed URL.")}) Tj`,
    "0 -20 Td",
    `(${escapePdf("Direct unauthenticated or under-tiered bucket access is denied by RLS.")}) Tj`,
    "ET",
  ].join("\n");

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

const SEED_MEDIA_SPECS = [
  {
    slug: "substation-transformer-backlog-q4",
    filename: "fieldnotes-transformer-backlog-q4.pdf",
    subtitle: "Premium day-zero release (+0d Premium / +7d Gold / +30d Basic)",
  },
  {
    slug: "custom-silicon-tco-benchmark",
    filename: "fieldnotes-custom-silicon-tco.pdf",
    subtitle: "Gold early-window release (published 10 days ago)",
  },
  {
    slug: "enterprise-rag-latency-audit",
    filename: "fieldnotes-enterprise-rag-audit.pdf",
    subtitle: "Basic archive-eligible release (published 35 days ago)",
  },
  {
    slug: "global-grid-interconnection-primer",
    filename: "fieldnotes-grid-interconnection-primer.pdf",
    subtitle: "Open-access primer (is_free = true)",
  },
] as const;

async function seedPrivateMedia() {
  let count = 0;

  for (const spec of SEED_MEDIA_SPECS) {
    const { data: item } = await admin
      .from("content_items")
      .select("id, title")
      .eq("slug", spec.slug)
      .single();

    if (!item) continue;

    const storagePath = `seeded/${spec.slug}/${spec.filename}`;
    const pdfBuffer = createSamplePdfBuffer(item.title, spec.subtitle);

    const { error: uploadErr } = await admin.storage
      .from("content-media")
      .upload(storagePath, pdfBuffer, {
        contentType: "application/pdf",
        upsert: true,
      });

    if (uploadErr) {
      throw new Error(`Storage upload failed for ${spec.filename}: ${uploadErr.message}`);
    }

    const { error: metaErr } = await admin.from("content_media").upsert(
      {
        content_id: item.id,
        storage_path: storagePath,
        filename: spec.filename,
        kind: "pdf",
        mime_type: "application/pdf",
        size_bytes: pdfBuffer.byteLength,
        is_seeded: true,
      },
      { onConflict: "storage_path" }
    );

    if (metaErr) {
      throw new Error(`Media metadata upsert failed: ${metaErr.message}`);
    }

    count += 1;
  }

  console.log(`Seeded ${count} private PDF attachments in content-media bucket.`);
}

async function main() {
  console.log("Seeding Fieldnotes demo users, subscriptions, and catalog...");

  let adminUserId = "";
  for (const account of DEMO_ACCOUNTS) {
    const id = await ensureDemoUser(account);
    if (account.key === "admin") {
      adminUserId = id;
    }
  }

  await seedContent(adminUserId);
  await seedPrivateMedia();
  console.log("Seed completed successfully.");
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
