#!/usr/bin/env bun

import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execSync } from "node:child_process";
import { scanClaudeConfig } from "./scanner";
import { generateDashboard } from "./template";

async function main() {
  const projectDir = process.argv[2] || process.cwd();

  console.log("Scanning Claude configuration...");
  const data = await scanClaudeConfig(projectDir);

  console.log(
    `Found: ${data.skills.length} skills, ${data.commands.length} commands, ` +
      `${data.memory.length} memory entries, ${data.stats.totalSessions} sessions`
  );

  console.log("Generating dashboard...");
  const html = generateDashboard(data);

  const outPath = join(tmpdir(), "claude-dashboard.html");
  await writeFile(outPath, html);
  console.log(`Dashboard written to ${outPath}`);

  // Open in browser
  const platform = process.platform;
  const openCmd =
    platform === "darwin"
      ? "open"
      : platform === "win32"
        ? "start"
        : "xdg-open";

  try {
    execSync(`${openCmd} "${outPath}"`);
    console.log("Opened in browser.");
  } catch {
    console.log(`Open manually: file://${outPath}`);
  }
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
