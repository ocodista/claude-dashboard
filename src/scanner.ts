import { readdir, readFile, stat } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { homedir } from "node:os";
import { execSync } from "node:child_process";
import { openSync, readSync, closeSync } from "node:fs";
import type {
  DashboardData,
  DailyTokenIO,
  SessionCard,
  InstructionSection,
  MemoryEntry,
  SkillItem,
  CommandItem,
  SettingsInfo,
  UsageStats,
  SessionInfo,
  CommitInfo,
} from "./types";

const CLAUDE_DIR = join(homedir(), ".claude");

function encodeProjectPath(projectDir: string): string {
  return projectDir.replaceAll("/", "-").replaceAll(".", "-");
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function safeReadFile(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf-8");
  } catch {
    return null;
  }
}

async function safeReaddir(path: string): Promise<string[]> {
  try {
    return await readdir(path);
  } catch {
    return [];
  }
}

function parseMarkdownSections(content: string): InstructionSection[] {
  const sections: InstructionSection[] = [];
  const lines = content.split("\n");
  let currentTitle = "";
  let currentContent: string[] = [];

  for (const line of lines) {
    const headerMatch = line.match(/^#{1,3}\s+(.+)/);
    if (headerMatch) {
      if (currentTitle) {
        sections.push({
          title: currentTitle,
          content: currentContent.join("\n").trim(),
          source: "",
        });
      }
      currentTitle = headerMatch[1];
      currentContent = [];
    } else {
      currentContent.push(line);
    }
  }

  if (currentTitle) {
    sections.push({
      title: currentTitle,
      content: currentContent.join("\n").trim(),
      source: "",
    });
  }

  return sections;
}

function extractFirstSentence(content: string): string {
  const cleaned = content
    .replace(/^#.*$/gm, "")
    .replace(/\n+/g, " ")
    .trim();
  const match = cleaned.match(/^[^.!?]+[.!?]/);
  return match ? match[0].trim() : cleaned.slice(0, 120);
}

async function scanInstructions(
  projectDir: string
): Promise<{ global: InstructionSection[]; project: InstructionSection[] }> {
  const globalPath = join(CLAUDE_DIR, "CLAUDE.md");
  const projectClaudePath = join(projectDir, ".claude", "CLAUDE.md");

  const globalContent = await safeReadFile(globalPath);
  const projectContent = await safeReadFile(projectClaudePath);

  const globalSections = globalContent
    ? parseMarkdownSections(globalContent).map((s) => ({
        ...s,
        source: "~/.claude/CLAUDE.md",
      }))
    : [];

  const projectSections = projectContent
    ? parseMarkdownSections(projectContent).map((s) => ({
        ...s,
        source: ".claude/CLAUDE.md",
      }))
    : [];

  return { global: globalSections, project: projectSections };
}

async function scanMemory(projectDir: string): Promise<MemoryEntry[]> {
  const encoded = encodeProjectPath(projectDir);
  const memoryDir = join(CLAUDE_DIR, "projects", encoded, "memory");

  if (!(await fileExists(memoryDir))) return [];

  const files = await safeReaddir(memoryDir);
  const entries: MemoryEntry[] = [];

  for (const file of files) {
    if (!file.endsWith(".md")) continue;
    const content = await safeReadFile(join(memoryDir, file));
    if (!content) continue;

    const sections = parseMarkdownSections(content);
    for (const section of sections) {
      const tags: string[] = [];
      if (section.content.includes("D1") || section.content.includes("database"))
        tags.push("database");
      if (section.content.includes("Hono") || section.content.includes("server"))
        tags.push("server");
      if (section.content.includes("test")) tags.push("testing");
      if (section.content.includes("pattern")) tags.push("pattern");
      if (section.content.includes("rule") || section.content.includes("constraint"))
        tags.push("constraint");

      entries.push({
        title: section.title,
        content: section.content,
        tags,
      });
    }
  }

  return entries;
}

async function scanSkills(projectDir: string): Promise<SkillItem[]> {
  const skills: SkillItem[] = [];

  // Global skills
  const globalSkillsDir = join(CLAUDE_DIR, "skills");
  const globalSkillNames = await safeReaddir(globalSkillsDir);
  for (const name of globalSkillNames) {
    const skillFile = join(globalSkillsDir, name, "SKILL.md");
    const content = await safeReadFile(skillFile);
    skills.push({
      name,
      description: content ? extractFirstSentence(content) : "",
      scope: "global",
      path: skillFile,
    });
  }

  // Project skills
  const projectSkillsDir = join(projectDir, ".claude", "skills");
  const projectSkillNames = await safeReaddir(projectSkillsDir);
  for (const name of projectSkillNames) {
    if (skills.some((s) => s.name === name)) continue; // skip dupes
    const skillFile = join(projectSkillsDir, name, "SKILL.md");
    const content = await safeReadFile(skillFile);
    skills.push({
      name,
      description: content ? extractFirstSentence(content) : "",
      scope: "project",
      path: skillFile,
    });
  }

  return skills;
}

async function scanCommands(
  projectDir: string,
  commandUsage: Record<string, number>
): Promise<CommandItem[]> {
  const commands: CommandItem[] = [];

  // Global commands
  const globalCmdsDir = join(CLAUDE_DIR, "commands");
  if (await fileExists(globalCmdsDir)) {
    const globalCmdFiles = await safeReaddir(globalCmdsDir);
    for (const file of globalCmdFiles) {
      if (!file.endsWith(".md")) continue;
      const name = file.replace(".md", "");
      const content = await safeReadFile(join(globalCmdsDir, file));
      commands.push({
        name,
        description: content ? extractFirstSentence(content) : "",
        usageCount: commandUsage[`/${name}`] || 0,
        path: join(globalCmdsDir, file),
      });
    }
  }

  // Project commands
  const projectCmdsDir = join(projectDir, ".claude", "commands");
  if (await fileExists(projectCmdsDir)) {
    const projectCmdFiles = await safeReaddir(projectCmdsDir);
    for (const file of projectCmdFiles) {
      if (!file.endsWith(".md")) continue;
      const name = file.replace(".md", "");
      if (commands.some((c) => c.name === name)) continue;
      const content = await safeReadFile(join(projectCmdsDir, file));
      commands.push({
        name,
        description: content ? extractFirstSentence(content) : "",
        usageCount: commandUsage[`/${name}`] || 0,
        path: join(projectCmdsDir, file),
      });
    }
  }

  return commands.sort((a, b) => b.usageCount - a.usageCount);
}

async function scanSettings(): Promise<SettingsInfo> {
  const settingsPath = join(CLAUDE_DIR, "settings.json");
  const raw = await safeReadFile(settingsPath);
  if (!raw) {
    return { model: "unknown", plugins: [], mcpServers: [], hooks: [], flags: [] };
  }

  const settings = JSON.parse(raw);

  const plugins = Object.entries(settings.enabledPlugins || {}).map(
    ([name, enabled]) => ({ name: name.split("@")[0], enabled: Boolean(enabled) })
  );

  const mcpServers = Object.entries(settings.mcpServers || {}).map(
    ([name, config]: [string, any]) => ({
      name,
      command: `${config.command} ${(config.args || []).join(" ")}`,
    })
  );

  const hooks: { event: string; description: string }[] = [];
  for (const [event, hookList] of Object.entries(settings.hooks || {})) {
    for (const hook of hookList as any[]) {
      for (const h of hook.hooks || []) {
        hooks.push({ event, description: h.command || h.type });
      }
    }
  }

  const flags: { key: string; value: string }[] = [];
  for (const [key, value] of Object.entries(settings.env || {})) {
    flags.push({ key, value: String(value) });
  }
  if (settings.alwaysThinkingEnabled) {
    flags.push({ key: "alwaysThinking", value: "true" });
  }
  if (settings.includeCoAuthoredBy === false) {
    flags.push({ key: "includeCoAuthoredBy", value: "false" });
  }

  return {
    model: settings.model || "unknown",
    plugins,
    mcpServers,
    hooks,
    flags,
  };
}

async function scanStats(): Promise<UsageStats> {
  const statsPath = join(CLAUDE_DIR, "stats-cache.json");
  const raw = await safeReadFile(statsPath);

  const empty: UsageStats = {
    totalSessions: 0,
    totalMessages: 0,
    firstSessionDate: "",
    dailyActivity: [],
    modelUsage: {},
    hourCounts: {},
    commandUsage: {},
    dailyModelTokens: [],
    dailyTokenIO: [],
  };

  if (!raw) return empty;

  const stats = JSON.parse(raw);

  // Mine command usage from history.jsonl
  const commandUsage: Record<string, number> = {};
  const historyPath = join(CLAUDE_DIR, "history.jsonl");
  const historyRaw = await safeReadFile(historyPath);
  if (historyRaw) {
    for (const line of historyRaw.split("\n")) {
      if (!line.trim()) continue;
      try {
        const entry = JSON.parse(line);
        const display = entry.display?.trim() || "";
        const match = display.match(/^\/([a-z][-a-z]*)\s/);
        if (match) {
          const cmd = `/${match[1]}`;
          commandUsage[cmd] = (commandUsage[cmd] || 0) + 1;
        }
      } catch {
        // skip malformed lines
      }
    }
  }

  return {
    totalSessions: stats.totalSessions || 0,
    totalMessages: stats.totalMessages || 0,
    firstSessionDate: stats.firstSessionDate || "",
    dailyActivity: stats.dailyActivity || [],
    modelUsage: stats.modelUsage || {},
    hourCounts: stats.hourCounts || {},
    commandUsage,
    dailyModelTokens: stats.dailyModelTokens || [],
    dailyTokenIO: [],
  };
}

async function scanAllSessions(): Promise<SessionCard[]> {
  const projectsDir = join(CLAUDE_DIR, "projects");
  const cards: SessionCard[] = [];
  const CHUNK = 8192;

  const projectDirs = await safeReaddir(projectsDir);
  for (const projDir of projectDirs) {
    const fullDir = join(projectsDir, projDir);
    const files = await safeReaddir(fullDir);

    for (const file of files) {
      if (!file.endsWith(".jsonl")) continue;
      const filePath = join(fullDir, file);

      // Read only the first 8KB for speed
      let chunk: string;
      try {
        const fd = openSync(filePath, "r");
        const buf = Buffer.alloc(CHUNK);
        const bytesRead = readSync(fd, buf, 0, CHUNK);
        closeSync(fd);
        chunk = buf.toString("utf-8", 0, bytesRead);
      } catch {
        continue;
      }

      let sessionId = "";
      let timestamp = "";
      let cwd = "";
      let branch = "";
      let summary = "";

      for (const line of chunk.split("\n")) {
        if (!line.trim()) continue;
        try {
          const obj = JSON.parse(line);
          if (obj.type !== "user") continue;
          if (obj.isMeta) continue;

          const content =
            typeof obj.message?.content === "string"
              ? obj.message.content
              : "";

          // Skip meta commands and empty content
          if (!content || content.startsWith("<") || content.length < 5)
            continue;

          // Skip slash commands that aren't real tasks
          if (/^\/(clear|login|compact|model|mcp|plugin|hooks|doctor|help|stats|usage|cost)\b/.test(content.trim()))
            continue;

          sessionId = obj.sessionId || file.replace(".jsonl", "");
          timestamp = obj.timestamp || "";
          cwd = obj.cwd || "";
          branch = obj.gitBranch || "";
          summary = content.replace(/\n/g, " ").trim().slice(0, 120);
          break;
        } catch {
          // skip malformed lines
        }
      }

      if (!summary) continue;

      const project = cwd ? basename(cwd) : projDir.split("-").pop() || "";

      cards.push({ sessionId, summary, project, branch, timestamp, cwd });
    }
  }

  return cards.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

async function mineTokenUsage(): Promise<DailyTokenIO[]> {
  const projectsDir = join(CLAUDE_DIR, "projects");
  const daily: Record<string, { i: number; o: number }> = {};

  const tsRe = /"timestamp":"(\d{4}-\d{2}-\d{2})/;
  const inRe = /"input_tokens":(\d+)/;
  const ccRe = /"cache_creation_input_tokens":(\d+)/;
  const outRe = /"output_tokens":(\d+)/;

  const projectDirs = await safeReaddir(projectsDir);
  for (const projDir of projectDirs) {
    const fullDir = join(projectsDir, projDir);
    const files = await safeReaddir(fullDir);

    for (const file of files) {
      if (!file.endsWith(".jsonl")) continue;
      const content = await safeReadFile(join(fullDir, file));
      if (!content) continue;

      for (const line of content.split("\n")) {
        if (!line.includes("output_tokens")) continue;
        const tsMatch = tsRe.exec(line);
        const outMatch = outRe.exec(line);
        if (!tsMatch || !outMatch) continue;

        const date = tsMatch[1];
        const inMatch = inRe.exec(line);
        const ccMatch = ccRe.exec(line);

        if (!daily[date]) daily[date] = { i: 0, o: 0 };
        daily[date].i += Number(inMatch?.[1] || 0) + Number(ccMatch?.[1] || 0);
        daily[date].o += Number(outMatch[1]);
      }
    }
  }

  return Object.entries(daily)
    .map(([date, tokens]) => ({
      date,
      inputTokens: tokens.i,
      outputTokens: tokens.o,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function scanSession(projectDir: string): SessionInfo {
  let branch = "";
  let untrackedFiles: string[] = [];
  let recentCommits: CommitInfo[] = [];

  try {
    branch = execSync("git branch --show-current", {
      cwd: projectDir,
      encoding: "utf-8",
    }).trim();
  } catch {}

  try {
    const statusOutput = execSync("git status --porcelain", {
      cwd: projectDir,
      encoding: "utf-8",
    }).trim();
    untrackedFiles = statusOutput
      .split("\n")
      .filter((l) => l.startsWith("??"))
      .map((l) => l.slice(3));
  } catch {}

  try {
    const logOutput = execSync(
      'git log --oneline -8 --format="%h %s"',
      { cwd: projectDir, encoding: "utf-8" }
    ).trim();
    recentCommits = logOutput.split("\n").map((line) => {
      const spaceIdx = line.indexOf(" ");
      return {
        hash: line.slice(0, spaceIdx),
        message: line.slice(spaceIdx + 1),
      };
    });
  } catch {}

  return { branch, untrackedFiles, recentCommits };
}

export async function scanClaudeConfig(
  projectDir?: string
): Promise<DashboardData> {
  const resolvedProject = resolve(projectDir || process.cwd());
  const projectName = basename(resolvedProject);

  const [instructions, memory, stats, settings, session, dailyTokenIO, sessions] =
    await Promise.all([
      scanInstructions(resolvedProject),
      scanMemory(resolvedProject),
      scanStats(),
      scanSettings(),
      Promise.resolve(scanSession(resolvedProject)),
      mineTokenUsage(),
      scanAllSessions(),
    ]);

  stats.dailyTokenIO = dailyTokenIO;

  const skills = await scanSkills(resolvedProject);
  const commands = await scanCommands(resolvedProject, stats.commandUsage);

  return {
    user: {
      claudeDir: CLAUDE_DIR,
      projectDir: resolvedProject,
      projectName,
    },
    session,
    instructions,
    memory,
    skills,
    commands,
    settings,
    stats,
    sessions,
  };
}
