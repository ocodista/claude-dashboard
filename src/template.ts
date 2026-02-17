import type { DashboardData } from "./types";

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function modelDisplayName(id: string): string {
  if (id.includes("opus-4-6")) return "Opus 4.6";
  if (id.includes("opus-4-5")) return "Opus 4.5";
  if (id.includes("sonnet-4-5")) return "Sonnet 4.5";
  if (id.includes("haiku-4-5")) return "Haiku 4.5";
  if (id.includes("sonnet")) return "Sonnet";
  if (id.includes("haiku")) return "Haiku";
  return id;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function generateDashboard(data: DashboardData): string {
  const totalTokens = Object.values(data.stats.modelUsage).reduce(
    (sum, m) => sum + m.outputTokens,
    0
  );

  const topModel = Object.entries(data.stats.modelUsage).sort(
    (a, b) => b[1].outputTokens - a[1].outputTokens
  )[0];

  // Build graph nodes and links
  const categories = [
    "Hub",
    "Instructions",
    "Memory",
    "Skills",
    "Commands",
    "Settings",
    "Integrations",
  ];

  const categoryColors = [
    "#a78bfa", // hub - violet
    "#4ade80", // instructions - green
    "#c084fc", // memory - purple
    "#60a5fa", // skills - blue
    "#fbbf24", // commands - amber
    "#22d3ee", // settings - cyan
    "#fb7185", // integrations - rose
  ];

  interface GraphNode {
    name: string;
    category: number;
    symbolSize: number;
    value: string;
    itemStyle?: { color: string };
  }

  interface GraphLink {
    source: string;
    target: string;
  }

  const nodes: GraphNode[] = [
    {
      name: "Claude Code",
      category: 0,
      symbolSize: 60,
      value: `${data.stats.totalSessions} sessions`,
      itemStyle: { color: "#a78bfa" },
    },
  ];
  const links: GraphLink[] = [];

  // Instruction nodes
  for (const s of [...data.instructions.global, ...data.instructions.project]) {
    nodes.push({
      name: s.title,
      category: 1,
      symbolSize: 25,
      value: s.source,
    });
    links.push({ source: "Claude Code", target: s.title });
  }

  // Memory nodes
  for (const m of data.memory) {
    nodes.push({
      name: m.title,
      category: 2,
      symbolSize: 22,
      value: m.content.slice(0, 80),
    });
    links.push({ source: "Claude Code", target: m.title });
  }

  // Skill nodes
  for (const s of data.skills) {
    nodes.push({
      name: s.name,
      category: 3,
      symbolSize: 28,
      value: s.description.slice(0, 80),
    });
    links.push({ source: "Claude Code", target: s.name });
  }

  // Command nodes
  for (const c of data.commands) {
    const size = Math.min(15 + c.usageCount * 2, 45);
    nodes.push({
      name: `/${c.name}`,
      category: 4,
      symbolSize: size,
      value: `Used ${c.usageCount}x`,
    });
    links.push({ source: "Claude Code", target: `/${c.name}` });
  }

  // Settings nodes
  for (const p of data.settings.plugins) {
    nodes.push({
      name: p.name,
      category: 5,
      symbolSize: 20,
      value: p.enabled ? "enabled" : "disabled",
    });
    links.push({ source: "Claude Code", target: p.name });
  }

  // Integration nodes
  for (const m of data.settings.mcpServers) {
    nodes.push({
      name: m.name,
      category: 6,
      symbolSize: 24,
      value: m.command,
    });
    links.push({ source: "Claude Code", target: m.name });
  }

  // Deduplicate node names
  const seen = new Set<string>();
  const uniqueNodes = nodes.filter((n) => {
    if (seen.has(n.name)) return false;
    seen.add(n.name);
    return true;
  });

  const uniqueLinks = links.filter((l) =>
    uniqueNodes.some((n) => n.name === l.target)
  );

  // Build board columns HTML
  const instructionCards = [
    ...data.instructions.global.map((s) => ({
      ...s,
      scope: "Global",
    })),
    ...data.instructions.project.map((s) => ({
      ...s,
      scope: "Project",
    })),
  ];

  const boardInstructionsHtml = instructionCards
    .map(
      (card) => `
    <div class="group rounded-lg border border-white/5 bg-white/[0.02] p-4 hover:border-white/10 hover:bg-white/[0.04] transition-all duration-200">
      <div class="flex items-center justify-between mb-2">
        <h4 class="text-sm font-semibold text-gray-100">${escapeHtml(card.title)}</h4>
        <span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-medium">${card.scope}</span>
      </div>
      <p class="text-xs text-gray-400 leading-relaxed line-clamp-3">${escapeHtml(card.content.slice(0, 150))}</p>
      <p class="text-[10px] text-gray-600 mt-2 font-mono">${escapeHtml(card.source)}</p>
    </div>`
    )
    .join("");

  const boardMemoryHtml = data.memory
    .map(
      (m) => `
    <div class="group rounded-lg border border-white/5 bg-white/[0.02] p-4 hover:border-white/10 hover:bg-white/[0.04] transition-all duration-200">
      <h4 class="text-sm font-semibold text-gray-100 mb-2">${escapeHtml(m.title)}</h4>
      <p class="text-xs text-gray-400 leading-relaxed line-clamp-3">${escapeHtml(m.content.slice(0, 150))}</p>
      ${
        m.tags.length
          ? `<div class="flex flex-wrap gap-1.5 mt-3">${m.tags.map((t) => `<span class="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-400">${t}</span>`).join("")}</div>`
          : ""
      }
    </div>`
    )
    .join("");

  const boardSkillsHtml = data.skills
    .map(
      (s) => `
    <div class="group rounded-lg border border-white/5 bg-white/[0.02] p-4 hover:border-white/10 hover:bg-white/[0.04] transition-all duration-200">
      <div class="flex items-center justify-between mb-2">
        <h4 class="text-sm font-semibold text-gray-100">${escapeHtml(s.name)}</h4>
        <span class="text-[10px] px-1.5 py-0.5 rounded ${s.scope === "global" ? "bg-blue-500/10 text-blue-400" : "bg-amber-500/10 text-amber-400"} font-medium">${s.scope}</span>
      </div>
      <p class="text-xs text-gray-400 leading-relaxed line-clamp-2">${escapeHtml(s.description)}</p>
    </div>`
    )
    .join("");

  const boardCommandsHtml = data.commands
    .map(
      (c) => `
    <div class="group rounded-lg border border-white/5 bg-white/[0.02] p-4 hover:border-white/10 hover:bg-white/[0.04] transition-all duration-200">
      <div class="flex items-center justify-between mb-2">
        <h4 class="text-sm font-semibold text-gray-100">/${escapeHtml(c.name)}</h4>
        ${c.usageCount > 0 ? `<span class="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 font-bold tabular-nums">${c.usageCount}x</span>` : `<span class="text-[10px] px-2 py-0.5 rounded-full bg-gray-500/10 text-gray-500 font-medium">0x</span>`}
      </div>
      <p class="text-xs text-gray-400 leading-relaxed line-clamp-2">${escapeHtml(c.description)}</p>
    </div>`
    )
    .join("");

  const settingsCards = [
    ...data.settings.plugins.map((p) => ({
      title: p.name,
      desc: p.enabled ? "Enabled" : "Disabled",
      tag: "plugin",
      tagColor: "rose",
    })),
    ...data.settings.mcpServers.map((m) => ({
      title: m.name,
      desc: m.command,
      tag: "mcp",
      tagColor: "cyan",
    })),
    ...data.settings.hooks.map((h) => ({
      title: h.event,
      desc: h.description,
      tag: "hook",
      tagColor: "violet",
    })),
    ...data.settings.flags.map((f) => ({
      title: f.key,
      desc: f.value,
      tag: "flag",
      tagColor: "emerald",
    })),
  ];

  const boardSettingsHtml = settingsCards
    .map(
      (card) => `
    <div class="group rounded-lg border border-white/5 bg-white/[0.02] p-4 hover:border-white/10 hover:bg-white/[0.04] transition-all duration-200">
      <div class="flex items-center justify-between mb-2">
        <h4 class="text-sm font-semibold text-gray-100">${escapeHtml(card.title)}</h4>
        <span class="text-[10px] px-1.5 py-0.5 rounded bg-${card.tagColor}-500/10 text-${card.tagColor}-400 font-medium">${card.tag}</span>
      </div>
      <p class="text-xs text-gray-400 leading-relaxed font-mono">${escapeHtml(card.desc)}</p>
    </div>`
    )
    .join("");

  const boardSessionHtml = `
    <div class="group rounded-lg border border-white/5 bg-white/[0.02] p-4 hover:border-white/10 hover:bg-white/[0.04] transition-all duration-200">
      <div class="flex items-center justify-between mb-2">
        <h4 class="text-sm font-semibold text-gray-100">${escapeHtml(data.session.branch || "no branch")}</h4>
        <span class="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 font-medium">branch</span>
      </div>
      <p class="text-xs text-gray-400">Active development branch</p>
    </div>
    ${data.session.recentCommits
      .slice(0, 5)
      .map(
        (c) => `
    <div class="group rounded-lg border border-white/5 bg-white/[0.02] p-3 hover:border-white/10 hover:bg-white/[0.04] transition-all duration-200">
      <div class="flex items-start gap-2">
        <code class="text-[10px] text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded shrink-0">${c.hash}</code>
        <p class="text-xs text-gray-400 leading-relaxed">${escapeHtml(c.message)}</p>
      </div>
    </div>`
      )
      .join("")}
    ${
      data.session.untrackedFiles.length
        ? `<div class="group rounded-lg border border-white/5 bg-white/[0.02] p-3">
        <p class="text-[10px] text-gray-500 uppercase tracking-wider mb-2 font-semibold">Untracked</p>
        ${data.session.untrackedFiles.map((f) => `<p class="text-xs text-gray-400 font-mono">${escapeHtml(f)}</p>`).join("")}
      </div>`
        : ""
    }`;

  // Prepare chart data as JSON
  const graphData = JSON.stringify({
    nodes: uniqueNodes,
    links: uniqueLinks,
    categories: categories.map((name, i) => ({
      name,
      itemStyle: { color: categoryColors[i] },
    })),
  });

  const heatmapData = JSON.stringify(
    data.stats.dailyActivity.map((d) => [d.date, d.messageCount])
  );

  const modelPieData = JSON.stringify(
    Object.entries(data.stats.modelUsage)
      .map(([id, usage]) => ({
        name: modelDisplayName(id),
        value: usage.outputTokens,
      }))
      .sort((a, b) => b.value - a.value)
  );

  const hourBarData = JSON.stringify(
    Array.from({ length: 24 }, (_, i) => [
      i,
      Number(data.stats.hourCounts[String(i)] || 0),
    ])
  );

  const dailyActivity = data.stats.dailyActivity;
  const dateRange =
    dailyActivity.length > 0
      ? [
          dailyActivity[0].date,
          dailyActivity[dailyActivity.length - 1].date,
        ]
      : ["2026-01-01", "2026-12-31"];
  const maxMessages = Math.max(...dailyActivity.map((d) => d.messageCount), 1);

  const tokenIOData = JSON.stringify(
    data.stats.dailyTokenIO.map((d) => ({
      date: d.date,
      in: d.inputTokens,
      out: d.outputTokens,
    }))
  );

  // Group sessions by time period
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().slice(0, 10);
  const weekAgo = new Date(now);
  weekAgo.setDate(weekAgo.getDate() - 7);
  const twoWeeksAgo = new Date(now);
  twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

  interface SessionBucket {
    label: string;
    color: string;
    cards: typeof data.sessions;
  }
  const sessionBuckets: SessionBucket[] = [
    { label: "Today", color: "#4ade80", cards: [] },
    { label: "Yesterday", color: "#60a5fa", cards: [] },
    { label: "This Week", color: "#a78bfa", cards: [] },
    { label: "Last Week", color: "#fbbf24", cards: [] },
    { label: "Older", color: "#64748b", cards: [] },
  ];

  for (const s of data.sessions) {
    const d = s.timestamp.slice(0, 10);
    const dt = new Date(s.timestamp);
    if (d === todayStr) sessionBuckets[0].cards.push(s);
    else if (d === yesterdayStr) sessionBuckets[1].cards.push(s);
    else if (dt >= weekAgo) sessionBuckets[2].cards.push(s);
    else if (dt >= twoWeeksAgo) sessionBuckets[3].cards.push(s);
    else sessionBuckets[4].cards.push(s);
  }

  function renderSessionCard(s: typeof data.sessions[0]): string {
    const time = new Date(s.timestamp).toLocaleTimeString("en", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const dateShort = new Date(s.timestamp).toLocaleDateString("en", {
      month: "short",
      day: "numeric",
    });
    return `
    <div class="group rounded-lg border border-white/5 bg-white/[0.02] p-3.5 hover:border-white/10 hover:bg-white/[0.04] transition-all duration-200">
      <p class="text-[13px] font-medium text-gray-100 leading-snug line-clamp-1 mb-1.5">${escapeHtml(s.summary)}</p>
      <p class="text-[11px] text-gray-400 leading-relaxed line-clamp-1">${escapeHtml(s.project)}${s.branch ? ` <span class="text-gray-600">/</span> <span class="text-blue-400/70">${escapeHtml(s.branch)}</span>` : ""}</p>
      <p class="text-[10px] text-gray-600 mt-1">${dateShort} at ${time}</p>
    </div>`;
  }

  const sessionsColumnsHtml = sessionBuckets
    .filter((b) => b.cards.length > 0)
    .map(
      (bucket) => `
      <div class="board-col flex-shrink-0">
        <div class="rounded-xl border border-white/[0.06] bg-white/[0.015] overflow-hidden">
          <div class="px-4 py-3 border-b border-white/[0.04] flex items-center gap-2.5">
            <div class="w-2.5 h-2.5 rounded-full" style="background:${bucket.color}"></div>
            <h3 class="text-sm font-semibold text-gray-200">${bucket.label}</h3>
          </div>
          <div class="p-3 flex flex-col gap-2 max-h-[75vh] overflow-y-auto">
            ${bucket.cards.map(renderSessionCard).join("")}
          </div>
        </div>
      </div>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en" class="dark">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Claude Dashboard — ${escapeHtml(data.user.projectName)}</title>
<script src="https://cdn.tailwindcss.com"></script>
<script src="https://cdn.jsdelivr.net/npm/echarts@5/dist/echarts.min.js"></script>
<script>
tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        surface: { 50: '#f8fafc', 900: '#0c0f1a', 950: '#060812' },
      },
      fontFamily: {
        mono: ['SF Mono', 'Fira Code', 'JetBrains Mono', 'monospace'],
      }
    }
  }
}
</script>
<style>
  @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes slideIn { from { opacity: 0; transform: translateX(-12px); } to { opacity: 1; transform: translateX(0); } }
  @keyframes pulse-glow { 0%, 100% { box-shadow: 0 0 0 0 rgba(167,139,250,0); } 50% { box-shadow: 0 0 20px 4px rgba(167,139,250,0.15); } }
  .animate-fade-in { animation: fadeIn 0.4s ease-out both; }
  .animate-slide-in { animation: slideIn 0.3s ease-out both; }
  .glow-pulse { animation: pulse-glow 3s ease-in-out infinite; }
  .line-clamp-2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .line-clamp-3 { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .tab-active { background: linear-gradient(135deg, rgba(167,139,250,0.15), rgba(96,165,250,0.15)); border-color: rgba(167,139,250,0.3); color: #e2e8f0; }
  ::-webkit-scrollbar { width: 6px; height: 6px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); border-radius: 3px; }
  ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.15); }
  .board-col { min-width: 280px; max-width: 320px; }
  .board-col:nth-child(1) .col-dot { background: #4ade80; }
  .board-col:nth-child(2) .col-dot { background: #c084fc; }
  .board-col:nth-child(3) .col-dot { background: #60a5fa; }
  .board-col:nth-child(4) .col-dot { background: #fbbf24; }
  .board-col:nth-child(5) .col-dot { background: #22d3ee; }
  .board-col:nth-child(6) .col-dot { background: #fb7185; }
  body { background: #060812; }
</style>
</head>
<body class="min-h-screen text-gray-100 antialiased">

<!-- Gradient background -->
<div class="fixed inset-0 -z-10">
  <div class="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,rgba(120,80,200,0.12),transparent)]"></div>
  <div class="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_80%_50%,rgba(59,130,246,0.06),transparent)]"></div>
</div>

<!-- Header -->
<header class="sticky top-0 z-50 backdrop-blur-xl bg-[#060812]/80 border-b border-white/[0.04]">
  <div class="max-w-[1800px] mx-auto px-6 py-4 flex items-center gap-4">
    <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center font-bold text-white text-lg glow-pulse">C</div>
    <div>
      <h1 class="text-base font-semibold text-white">Claude Dashboard</h1>
      <p class="text-xs text-gray-500">${escapeHtml(data.user.projectName)} &middot; ${escapeHtml(data.session.branch || "—")}</p>
    </div>

    <!-- Stats pills -->
    <div class="ml-auto flex items-center gap-3">
      <div class="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06]">
        <div class="w-1.5 h-1.5 rounded-full bg-emerald-400"></div>
        <span class="text-xs text-gray-400"><span class="text-white font-semibold">${formatNumber(data.stats.totalSessions)}</span> sessions</span>
      </div>
      <div class="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06]">
        <div class="w-1.5 h-1.5 rounded-full bg-blue-400"></div>
        <span class="text-xs text-gray-400"><span class="text-white font-semibold">${formatNumber(data.stats.totalMessages)}</span> messages</span>
      </div>
      <div class="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06]">
        <div class="w-1.5 h-1.5 rounded-full bg-violet-400"></div>
        <span class="text-xs text-gray-400"><span class="text-white font-semibold">${formatNumber(totalTokens)}</span> tokens out</span>
      </div>
      <div class="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06]">
        <div class="w-1.5 h-1.5 rounded-full bg-amber-400"></div>
        <span class="text-xs text-gray-400">Model: <span class="text-white font-semibold">${topModel ? modelDisplayName(topModel[0]) : "—"}</span></span>
      </div>
    </div>
  </div>

  <!-- Tabs -->
  <div class="max-w-[1800px] mx-auto px-6 pb-0 flex gap-1">
    <button onclick="switchTab('board')" id="tab-board" class="tab-btn px-4 py-2 text-sm font-medium rounded-t-lg border border-transparent border-b-0 text-gray-400 hover:text-gray-200 transition-colors tab-active">
      <svg class="inline w-4 h-4 mr-1.5 -mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2"/></svg>
      Board
    </button>
    <button onclick="switchTab('graph')" id="tab-graph" class="tab-btn px-4 py-2 text-sm font-medium rounded-t-lg border border-transparent border-b-0 text-gray-400 hover:text-gray-200 transition-colors">
      <svg class="inline w-4 h-4 mr-1.5 -mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
      Graph
    </button>
    <button onclick="switchTab('sessions')" id="tab-sessions" class="tab-btn px-4 py-2 text-sm font-medium rounded-t-lg border border-transparent border-b-0 text-gray-400 hover:text-gray-200 transition-colors">
      <svg class="inline w-4 h-4 mr-1.5 -mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>
      Sessions
    </button>
    <button onclick="switchTab('activity')" id="tab-activity" class="tab-btn px-4 py-2 text-sm font-medium rounded-t-lg border border-transparent border-b-0 text-gray-400 hover:text-gray-200 transition-colors">
      <svg class="inline w-4 h-4 mr-1.5 -mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>
      Activity
    </button>
  </div>
</header>

<!-- BOARD VIEW -->
<div id="view-board" class="view-panel animate-fade-in">
  <div class="max-w-[1800px] mx-auto p-6">
    <div class="flex gap-4 overflow-x-auto pb-4" style="align-items: flex-start;">

      <!-- Instructions Column -->
      <div class="board-col flex-shrink-0">
        <div class="rounded-xl border border-white/[0.06] bg-white/[0.015] overflow-hidden">
          <div class="px-4 py-3 border-b border-white/[0.04] flex items-center gap-2.5">
            <div class="col-dot w-2.5 h-2.5 rounded-full"></div>
            <h3 class="text-sm font-semibold text-gray-200">Instructions</h3>
          </div>
          <div class="p-3 flex flex-col gap-2.5 max-h-[70vh] overflow-y-auto">
            ${boardInstructionsHtml}
          </div>
        </div>
      </div>

      <!-- Memory Column -->
      <div class="board-col flex-shrink-0">
        <div class="rounded-xl border border-white/[0.06] bg-white/[0.015] overflow-hidden">
          <div class="px-4 py-3 border-b border-white/[0.04] flex items-center gap-2.5">
            <div class="col-dot w-2.5 h-2.5 rounded-full"></div>
            <h3 class="text-sm font-semibold text-gray-200">Memory</h3>
          </div>
          <div class="p-3 flex flex-col gap-2.5 max-h-[70vh] overflow-y-auto">
            ${boardMemoryHtml}
          </div>
        </div>
      </div>

      <!-- Skills Column -->
      <div class="board-col flex-shrink-0">
        <div class="rounded-xl border border-white/[0.06] bg-white/[0.015] overflow-hidden">
          <div class="px-4 py-3 border-b border-white/[0.04] flex items-center gap-2.5">
            <div class="col-dot w-2.5 h-2.5 rounded-full"></div>
            <h3 class="text-sm font-semibold text-gray-200">Skills</h3>
          </div>
          <div class="p-3 flex flex-col gap-2.5 max-h-[70vh] overflow-y-auto">
            ${boardSkillsHtml}
          </div>
        </div>
      </div>

      <!-- Commands Column -->
      <div class="board-col flex-shrink-0">
        <div class="rounded-xl border border-white/[0.06] bg-white/[0.015] overflow-hidden">
          <div class="px-4 py-3 border-b border-white/[0.04] flex items-center gap-2.5">
            <div class="col-dot w-2.5 h-2.5 rounded-full"></div>
            <h3 class="text-sm font-semibold text-gray-200">Commands</h3>
          </div>
          <div class="p-3 flex flex-col gap-2.5 max-h-[70vh] overflow-y-auto">
            ${boardCommandsHtml}
          </div>
        </div>
      </div>

      <!-- Settings & Integrations Column -->
      <div class="board-col flex-shrink-0">
        <div class="rounded-xl border border-white/[0.06] bg-white/[0.015] overflow-hidden">
          <div class="px-4 py-3 border-b border-white/[0.04] flex items-center gap-2.5">
            <div class="col-dot w-2.5 h-2.5 rounded-full"></div>
            <h3 class="text-sm font-semibold text-gray-200">Settings</h3>
          </div>
          <div class="p-3 flex flex-col gap-2.5 max-h-[70vh] overflow-y-auto">
            <div class="group rounded-lg border border-violet-500/20 bg-violet-500/[0.04] p-4">
              <div class="flex items-center justify-between mb-1">
                <h4 class="text-sm font-semibold text-white">${escapeHtml(data.settings.model)}</h4>
                <span class="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 font-bold">MODEL</span>
              </div>
              <p class="text-xs text-gray-400">Primary model for this session</p>
            </div>
            ${boardSettingsHtml}
          </div>
        </div>
      </div>

      <!-- Session Column -->
      <div class="board-col flex-shrink-0">
        <div class="rounded-xl border border-white/[0.06] bg-white/[0.015] overflow-hidden">
          <div class="px-4 py-3 border-b border-white/[0.04] flex items-center gap-2.5">
            <div class="col-dot w-2.5 h-2.5 rounded-full"></div>
            <h3 class="text-sm font-semibold text-gray-200">Session</h3>
          </div>
          <div class="p-3 flex flex-col gap-2.5 max-h-[70vh] overflow-y-auto">
            ${boardSessionHtml}
          </div>
        </div>
      </div>

    </div>
  </div>
</div>

<!-- GRAPH VIEW -->
<div id="view-graph" class="view-panel hidden">
  <div class="w-full" style="height: calc(100vh - 120px);">
    <div id="graph-chart" class="w-full h-full"></div>
  </div>
</div>

<!-- SESSIONS VIEW -->
<div id="view-sessions" class="view-panel hidden">
  <div class="max-w-[1800px] mx-auto p-6">
    <div class="flex gap-4 overflow-x-auto pb-4" style="align-items: flex-start;">
      ${sessionsColumnsHtml}
    </div>
  </div>
</div>

<!-- ACTIVITY VIEW -->
<div id="view-activity" class="view-panel hidden">
  <div class="max-w-[1400px] mx-auto p-6 space-y-6">

    <!-- Stats row -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div class="rounded-xl border border-white/[0.06] bg-white/[0.015] p-5">
        <p class="text-xs text-gray-500 uppercase tracking-wider mb-1">Sessions</p>
        <p class="text-2xl font-bold text-white">${formatNumber(data.stats.totalSessions)}</p>
        <p class="text-[10px] text-gray-600 mt-1">since ${data.stats.firstSessionDate ? new Date(data.stats.firstSessionDate).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" }) : "—"}</p>
      </div>
      <div class="rounded-xl border border-white/[0.06] bg-white/[0.015] p-5">
        <p class="text-xs text-gray-500 uppercase tracking-wider mb-1">Messages</p>
        <p class="text-2xl font-bold text-white">${formatNumber(data.stats.totalMessages)}</p>
        <p class="text-[10px] text-gray-600 mt-1">${(data.stats.totalMessages / Math.max(data.stats.totalSessions, 1)).toFixed(0)} avg per session</p>
      </div>
      <div class="rounded-xl border border-white/[0.06] bg-white/[0.015] p-5">
        <p class="text-xs text-gray-500 uppercase tracking-wider mb-1">Output Tokens</p>
        <p class="text-2xl font-bold text-white">${formatNumber(totalTokens)}</p>
        <p class="text-[10px] text-gray-600 mt-1">across ${Object.keys(data.stats.modelUsage).length} models</p>
      </div>
      <div class="rounded-xl border border-white/[0.06] bg-white/[0.015] p-5">
        <p class="text-xs text-gray-500 uppercase tracking-wider mb-1">Top Model</p>
        <p class="text-2xl font-bold text-white">${topModel ? modelDisplayName(topModel[0]) : "—"}</p>
        <p class="text-[10px] text-gray-600 mt-1">${topModel ? formatNumber(topModel[1].outputTokens) + " output tokens" : ""}</p>
      </div>
    </div>

    <!-- Productivity line chart -->
    <div class="rounded-xl border border-white/[0.06] bg-white/[0.015] p-5">
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-sm font-semibold text-gray-200">Productivity — Tokens In vs Out</h3>
        <div class="flex items-center gap-4 text-[11px]">
          <span class="flex items-center gap-1.5"><span class="w-3 h-[2px] rounded bg-violet-400 inline-block"></span><span class="text-gray-400">Tokens In</span></span>
          <span class="flex items-center gap-1.5"><span class="w-3 h-[2px] rounded bg-emerald-400 inline-block"></span><span class="text-gray-400">Tokens Out</span></span>
        </div>
      </div>
      <div id="productivity-chart" style="width: 100%; height: 350px;"></div>
    </div>

    <!-- Heatmap -->
    <div class="rounded-xl border border-white/[0.06] bg-white/[0.015] p-5">
      <h3 class="text-sm font-semibold text-gray-200 mb-4">Daily Activity</h3>
      <div id="heatmap-chart" style="width: 100%; height: 200px;"></div>
    </div>

    <!-- Two-col charts -->
    <div class="grid md:grid-cols-2 gap-6">
      <div class="rounded-xl border border-white/[0.06] bg-white/[0.015] p-5">
        <h3 class="text-sm font-semibold text-gray-200 mb-4">Model Usage</h3>
        <div id="model-chart" style="width: 100%; height: 300px;"></div>
      </div>
      <div class="rounded-xl border border-white/[0.06] bg-white/[0.015] p-5">
        <h3 class="text-sm font-semibold text-gray-200 mb-4">Activity by Hour</h3>
        <div id="hour-chart" style="width: 100%; height: 300px;"></div>
      </div>
    </div>

    <!-- Command usage chart -->
    <div class="rounded-xl border border-white/[0.06] bg-white/[0.015] p-5">
      <h3 class="text-sm font-semibold text-gray-200 mb-4">Command Usage</h3>
      <div id="command-chart" style="width: 100%; height: 350px;"></div>
    </div>
  </div>
</div>

<script>
// === DATA ===
const GRAPH_DATA = ${graphData};
const HEATMAP_DATA = ${heatmapData};
const MODEL_PIE_DATA = ${modelPieData};
const HOUR_BAR_DATA = ${hourBarData};
const COMMAND_USAGE = ${JSON.stringify(
    Object.entries(data.stats.commandUsage)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
  )};
const DATE_RANGE = ${JSON.stringify(dateRange)};
const TOKEN_IO_DATA = ${tokenIOData};
const MAX_MESSAGES = ${maxMessages};

// === TAB SWITCHING ===
function switchTab(tab) {
  document.querySelectorAll('.view-panel').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('tab-active'));
  document.getElementById('view-' + tab).classList.remove('hidden');
  document.getElementById('tab-' + tab).classList.add('tab-active');

  // Lazy-init charts
  if (tab === 'graph' && !window._graphInit) initGraph();
  if (tab === 'activity' && !window._activityInit) initActivity();
}

// === GRAPH ===
function initGraph() {
  window._graphInit = true;
  const chart = echarts.init(document.getElementById('graph-chart'), null, { renderer: 'canvas' });

  chart.setOption({
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(15,20,35,0.95)',
      borderColor: 'rgba(255,255,255,0.08)',
      textStyle: { color: '#e2e8f0', fontSize: 12 },
      formatter: function(params) {
        if (params.dataType === 'node') {
          return '<b>' + params.name + '</b><br/><span style="color:#94a3b8">' + (params.data.value || '') + '</span>';
        }
        return params.name;
      }
    },
    legend: {
      data: GRAPH_DATA.categories.map(c => c.name),
      orient: 'vertical',
      right: 20,
      top: 20,
      textStyle: { color: '#94a3b8', fontSize: 11 },
      icon: 'circle',
      itemWidth: 8,
      itemHeight: 8,
    },
    animationDuration: 2000,
    animationEasingUpdate: 'quinticInOut',
    series: [{
      type: 'graph',
      layout: 'force',
      data: GRAPH_DATA.nodes.map(function(n) {
        return {
          ...n,
          label: {
            show: n.category === 0 || n.symbolSize > 30,
            color: '#e2e8f0',
            fontSize: n.category === 0 ? 14 : 11,
            fontWeight: n.category === 0 ? 'bold' : 'normal',
          },
          itemStyle: n.itemStyle || {}
        };
      }),
      links: GRAPH_DATA.links.map(function(l) {
        return { ...l, lineStyle: { color: 'rgba(255,255,255,0.06)', width: 1.5 } };
      }),
      categories: GRAPH_DATA.categories,
      roam: true,
      draggable: true,
      label: { position: 'right' },
      force: {
        initLayout: 'circular',
        repulsion: 280,
        gravity: 0.12,
        edgeLength: [80, 200],
        friction: 0.6,
      },
      emphasis: {
        focus: 'adjacency',
        lineStyle: { width: 3, color: '#a78bfa' },
        itemStyle: { borderWidth: 3, borderColor: '#a78bfa' },
      },
    }]
  });

  window.addEventListener('resize', () => chart.resize());
}

// === ACTIVITY CHARTS ===
function initActivity() {
  window._activityInit = true;

  // Productivity line chart (tokens in vs out)
  const prodChart = echarts.init(document.getElementById('productivity-chart'));
  const dates = TOKEN_IO_DATA.map(d => d.date);
  const tokensIn = TOKEN_IO_DATA.map(d => d.in);
  const tokensOut = TOKEN_IO_DATA.map(d => d.out);

  prodChart.setOption({
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(15,20,35,0.95)',
      borderColor: 'rgba(255,255,255,0.08)',
      textStyle: { color: '#e2e8f0', fontSize: 12 },
      formatter: function(params) {
        var date = params[0].axisValue;
        var lines = '<b>' + date + '</b>';
        params.forEach(function(p) {
          var val = p.value;
          var formatted = val >= 1000000 ? (val / 1000000).toFixed(1) + 'M' : val >= 1000 ? (val / 1000).toFixed(1) + 'K' : val;
          lines += '<br/><span style="color:' + p.color + '">' + p.marker + '</span> ' + p.seriesName + ': <b>' + formatted + '</b>';
        });
        return lines;
      }
    },
    legend: { show: false },
    grid: { left: 65, right: 65, top: 30, bottom: 30 },
    xAxis: {
      type: 'category',
      data: dates,
      axisLine: { lineStyle: { color: '#1e293b' } },
      axisLabel: { color: '#64748b', fontSize: 10, rotate: 30 },
      axisTick: { show: false },
    },
    yAxis: [
      {
        type: 'value',
        name: 'Tokens In',
        nameTextStyle: { color: '#a78bfa', fontSize: 10 },
        position: 'left',
        axisLine: { show: true, lineStyle: { color: '#a78bfa44' } },
        axisLabel: {
          color: '#a78bfa',
          fontSize: 10,
          formatter: function(v) { return v >= 1000000 ? (v/1000000).toFixed(0) + 'M' : v >= 1000 ? (v/1000).toFixed(0) + 'K' : v; }
        },
        splitLine: { lineStyle: { color: '#1e293b', type: 'dashed' } },
      },
      {
        type: 'value',
        name: 'Tokens Out',
        nameTextStyle: { color: '#4ade80', fontSize: 10 },
        position: 'right',
        axisLine: { show: true, lineStyle: { color: '#4ade8044' } },
        axisLabel: {
          color: '#4ade80',
          fontSize: 10,
          formatter: function(v) { return v >= 1000000 ? (v/1000000).toFixed(0) + 'M' : v >= 1000 ? (v/1000).toFixed(0) + 'K' : v; }
        },
        splitLine: { show: false },
      }
    ],
    series: [
      {
        name: 'Tokens In',
        type: 'line',
        yAxisIndex: 0,
        data: tokensIn,
        smooth: 0.4,
        symbol: 'circle',
        symbolSize: 5,
        showSymbol: false,
        lineStyle: { color: '#a78bfa', width: 2.5 },
        itemStyle: { color: '#a78bfa' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(167,139,250,0.25)' },
            { offset: 1, color: 'rgba(167,139,250,0.02)' }
          ])
        },
        emphasis: { focus: 'series' },
      },
      {
        name: 'Tokens Out',
        type: 'line',
        yAxisIndex: 1,
        data: tokensOut,
        smooth: 0.4,
        symbol: 'circle',
        symbolSize: 5,
        showSymbol: false,
        lineStyle: { color: '#4ade80', width: 2.5 },
        itemStyle: { color: '#4ade80' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(74,222,128,0.20)' },
            { offset: 1, color: 'rgba(74,222,128,0.02)' }
          ])
        },
        emphasis: { focus: 'series' },
      }
    ]
  });

  // Heatmap
  const heatmap = echarts.init(document.getElementById('heatmap-chart'));
  heatmap.setOption({
    backgroundColor: 'transparent',
    tooltip: {
      backgroundColor: 'rgba(15,20,35,0.95)',
      borderColor: 'rgba(255,255,255,0.08)',
      textStyle: { color: '#e2e8f0', fontSize: 12 },
      formatter: function(p) {
        return '<b>' + p.value[0] + '</b><br/>' + p.value[1].toLocaleString() + ' messages';
      }
    },
    visualMap: {
      min: 0,
      max: MAX_MESSAGES,
      calculable: false,
      orient: 'horizontal',
      right: 20,
      bottom: 0,
      itemWidth: 12,
      itemHeight: 80,
      textStyle: { color: '#64748b', fontSize: 10 },
      inRange: { color: ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'] },
    },
    calendar: {
      range: DATE_RANGE,
      cellSize: ['auto', 16],
      top: 30,
      left: 50,
      right: 140,
      itemStyle: { borderWidth: 3, borderColor: '#060812', color: '#161b22' },
      splitLine: { show: false },
      dayLabel: { color: '#4a5568', fontSize: 10, nameMap: 'en' },
      monthLabel: { color: '#64748b', fontSize: 11 },
      yearLabel: { show: false },
    },
    series: [{
      type: 'heatmap',
      coordinateSystem: 'calendar',
      data: HEATMAP_DATA,
    }]
  });

  // Model pie
  const modelChart = echarts.init(document.getElementById('model-chart'));
  const modelColors = { 'Opus 4.6': '#a78bfa', 'Opus 4.5': '#8b5cf6', 'Sonnet 4.5': '#60a5fa', 'Haiku 4.5': '#22d3ee', 'Sonnet': '#3b82f6', 'Haiku': '#06b6d4' };
  modelChart.setOption({
    backgroundColor: 'transparent',
    tooltip: {
      backgroundColor: 'rgba(15,20,35,0.95)',
      borderColor: 'rgba(255,255,255,0.08)',
      textStyle: { color: '#e2e8f0', fontSize: 12 },
      formatter: function(p) { return '<b>' + p.name + '</b><br/>' + p.value.toLocaleString() + ' tokens (' + p.percent + '%)'; }
    },
    series: [{
      type: 'pie',
      radius: ['45%', '70%'],
      center: ['50%', '50%'],
      avoidLabelOverlap: true,
      padAngle: 2,
      itemStyle: { borderRadius: 6, borderColor: '#060812', borderWidth: 3 },
      label: { color: '#94a3b8', fontSize: 11, formatter: '{b}\\n{d}%' },
      labelLine: { lineStyle: { color: '#334155' } },
      emphasis: { label: { fontSize: 13, fontWeight: 'bold' }, itemStyle: { shadowBlur: 20, shadowColor: 'rgba(167,139,250,0.3)' } },
      data: MODEL_PIE_DATA.map(function(d) { return { ...d, itemStyle: { color: modelColors[d.name] || '#64748b' } }; }),
    }]
  });

  // Hour bar
  const hourChart = echarts.init(document.getElementById('hour-chart'));
  hourChart.setOption({
    backgroundColor: 'transparent',
    tooltip: {
      backgroundColor: 'rgba(15,20,35,0.95)',
      borderColor: 'rgba(255,255,255,0.08)',
      textStyle: { color: '#e2e8f0', fontSize: 12 },
      formatter: function(p) { return p.value[0] + ':00 — ' + p.value[1] + ' sessions'; }
    },
    grid: { left: 40, right: 20, top: 10, bottom: 30 },
    xAxis: {
      type: 'category',
      data: Array.from({length: 24}, (_, i) => i + 'h'),
      axisLine: { lineStyle: { color: '#1e293b' } },
      axisLabel: { color: '#64748b', fontSize: 10 },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisLabel: { color: '#64748b', fontSize: 10 },
      splitLine: { lineStyle: { color: '#1e293b', type: 'dashed' } },
    },
    series: [{
      type: 'bar',
      data: HOUR_BAR_DATA.map(function(d) {
        return { value: d, itemStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: '#a78bfa' }, { offset: 1, color: '#6366f1' }]), borderRadius: [3, 3, 0, 0] } };
      }),
      barWidth: '60%',
    }]
  });

  // Command bar
  const cmdChart = echarts.init(document.getElementById('command-chart'));
  const cmdNames = COMMAND_USAGE.map(c => c[0]);
  const cmdValues = COMMAND_USAGE.map(c => c[1]);
  cmdChart.setOption({
    backgroundColor: 'transparent',
    tooltip: {
      backgroundColor: 'rgba(15,20,35,0.95)',
      borderColor: 'rgba(255,255,255,0.08)',
      textStyle: { color: '#e2e8f0', fontSize: 12 },
    },
    grid: { left: 120, right: 40, top: 10, bottom: 20 },
    xAxis: {
      type: 'value',
      axisLine: { show: false },
      axisLabel: { color: '#64748b', fontSize: 10 },
      splitLine: { lineStyle: { color: '#1e293b', type: 'dashed' } },
    },
    yAxis: {
      type: 'category',
      data: cmdNames.reverse(),
      axisLine: { lineStyle: { color: '#1e293b' } },
      axisLabel: { color: '#94a3b8', fontSize: 11, fontFamily: 'SF Mono, Fira Code, monospace' },
      axisTick: { show: false },
    },
    series: [{
      type: 'bar',
      data: cmdValues.reverse().map(function(v, i) {
        var ratio = v / (cmdValues[cmdValues.length - 1] || 1);
        return {
          value: v,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
              { offset: 0, color: '#6366f1' },
              { offset: 1, color: '#a78bfa' }
            ]),
            borderRadius: [0, 4, 4, 0],
          }
        };
      }),
      barWidth: '65%',
      label: { show: true, position: 'right', color: '#94a3b8', fontSize: 11, fontWeight: 'bold' },
    }]
  });

  window.addEventListener('resize', () => {
    prodChart.resize();
    heatmap.resize();
    modelChart.resize();
    hourChart.resize();
    cmdChart.resize();
  });
}

// Init board view (default)
document.addEventListener('DOMContentLoaded', function() {
  // Board is default, no chart init needed
});
</script>

</body>
</html>`;
}
