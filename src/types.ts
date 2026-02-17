export interface DashboardData {
  user: UserInfo;
  session: SessionInfo;
  instructions: InstructionSet;
  memory: MemoryEntry[];
  skills: SkillItem[];
  commands: CommandItem[];
  settings: SettingsInfo;
  stats: UsageStats;
  sessions: SessionCard[];
}

export interface UserInfo {
  claudeDir: string;
  projectDir: string;
  projectName: string;
}

export interface SessionInfo {
  branch: string;
  untrackedFiles: string[];
  recentCommits: CommitInfo[];
}

export interface CommitInfo {
  hash: string;
  message: string;
}

export interface InstructionSet {
  global: InstructionSection[];
  project: InstructionSection[];
}

export interface InstructionSection {
  title: string;
  content: string;
  source: string;
}

export interface MemoryEntry {
  title: string;
  content: string;
  tags: string[];
}

export interface SkillItem {
  name: string;
  description: string;
  scope: "global" | "project";
  path: string;
}

export interface CommandItem {
  name: string;
  description: string;
  usageCount: number;
  path: string;
}

export interface SettingsInfo {
  model: string;
  plugins: PluginItem[];
  mcpServers: McpServerItem[];
  hooks: HookItem[];
  flags: FlagItem[];
}

export interface PluginItem {
  name: string;
  enabled: boolean;
}

export interface McpServerItem {
  name: string;
  command: string;
}

export interface HookItem {
  event: string;
  description: string;
}

export interface FlagItem {
  key: string;
  value: string;
}

export interface UsageStats {
  totalSessions: number;
  totalMessages: number;
  firstSessionDate: string;
  dailyActivity: DailyActivity[];
  modelUsage: Record<string, ModelUsageEntry>;
  hourCounts: Record<string, number>;
  commandUsage: Record<string, number>;
  dailyModelTokens: DailyModelTokens[];
  dailyTokenIO: DailyTokenIO[];
}

export interface DailyActivity {
  date: string;
  messageCount: number;
  sessionCount: number;
  toolCallCount: number;
}

export interface ModelUsageEntry {
  inputTokens: number;
  outputTokens: number;
  cacheReadInputTokens: number;
  cacheCreationInputTokens: number;
}

export interface DailyModelTokens {
  date: string;
  tokensByModel: Record<string, number>;
}

export interface DailyTokenIO {
  date: string;
  inputTokens: number;
  outputTokens: number;
}

export interface SessionCard {
  sessionId: string;
  summary: string;
  project: string;
  branch: string;
  timestamp: string;
  cwd: string;
}
