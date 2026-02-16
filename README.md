# Claude Dashboard

Beautiful interactive dashboard for your Claude Code configuration, usage stats, and session insights.

Built with **TailwindCSS** + **Apache ECharts**. Zero dependencies — generates a self-contained HTML file.

## Views

### Board
Trello-style kanban board showing all your active Claude sections:
- **Instructions** — CLAUDE.md files (global + project)
- **Memory** — persistent notes and patterns
- **Skills** — active skill definitions
- **Commands** — slash commands with usage counts
- **Settings** — model, plugins, MCP servers, hooks, flags
- **Session** — current branch, recent commits, untracked files

### Graph
Force-directed network visualization of your entire Claude configuration. See how skills, commands, memory, and settings relate to each other.

### Activity
GitHub-style contribution heatmap, model usage breakdown, hourly activity distribution, and command usage rankings — all powered by your local `stats-cache.json` and `history.jsonl`.

## Usage

```bash
# From any project directory
bun run ~/claude-dashboard/src/cli.ts

# Or specify a project path
bun run ~/claude-dashboard/src/cli.ts /path/to/your/project
```

The dashboard scans `~/.claude/` for configuration, stats, and history, then generates a self-contained HTML file and opens it in your browser.

## What it reads

| Source | Data |
|---|---|
| `~/.claude/CLAUDE.md` | Global instructions |
| `<project>/.claude/CLAUDE.md` | Project instructions |
| `~/.claude/settings.json` | Model, plugins, MCP servers, hooks |
| `~/.claude/skills/` | Global skill definitions |
| `<project>/.claude/skills/` | Project skill definitions |
| `<project>/.claude/commands/` | Project commands |
| `~/.claude/projects/<encoded>/memory/` | Persistent memory |
| `~/.claude/stats-cache.json` | Usage statistics |
| `~/.claude/history.jsonl` | Command invocation counts |

## Extending

The dashboard uses a clean `DashboardData` interface (see `src/types.ts`). To add new sections:

1. Add the type to `src/types.ts`
2. Add scanning logic to `src/scanner.ts`
3. Add the board column and/or graph nodes to `src/template.ts`

## Tech Stack

- **Runtime**: [Bun](https://bun.sh)
- **Styling**: [Tailwind CSS](https://tailwindcss.com) (Play CDN)
- **Charts**: [Apache ECharts](https://echarts.apache.org)
- **Language**: TypeScript

## License

MIT
