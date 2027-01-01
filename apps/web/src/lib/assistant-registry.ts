export interface ProductGuideEntry {
  id: string;
  feature: string;
  keywords: RegExp;
  explanation: string;
  steps: string[];
  actionLabel: string;
  buildHref: (workspaceId: string, projectId?: string) => string;
}

export const PRODUCT_GUIDES: ProductGuideEntry[] = [
  {
    id: "create-project",
    feature: "Create a project",
    keywords: /\b(create|start|new|add)\b.*\bproject\b|\bhow do i.*project/i,
    explanation:
      "Projects group tasks, deadlines, discussions, and decisions together. You can start manually or draft a plan from a rough brief using AI.",
    steps: [
      "Open Projects from the left sidebar.",
      "Open a project and choose Plan with AI to turn a brief into tasks.",
      "Review the suggested tasks and deadlines before saving.",
    ],
    actionLabel: "Open projects",
    buildHref: (ws) => `/w/${ws}/projects`,
  },
  {
    id: "assign-task",
    feature: "Create or assign a task",
    keywords: /\b(assign|create|add)\b.*\btask\b|\bwho owns\b/i,
    explanation:
      "Inside any project's Tasks tab you can quick-add tasks, change status between Planned, In progress, In review, and Done, or open a task to edit details.",
    steps: [
      "Open the project and go to Tasks.",
      "Type a title in Quick add task and press Add task.",
      "Open the task to review deadlines, owners, and connected tasks.",
    ],
    actionLabel: "View tasks",
    buildHref: (ws, p) => (p ? `/w/${ws}/projects/${p}/work` : `/w/${ws}/projects`),
  },
  {
    id: "change-deadline",
    feature: "Change a deadline safely",
    keywords: /\b(change|move|update|shift)\b.*\b(deadline|due date|date)\b/i,
    explanation:
      "Strata checks connected tasks whenever a deadline shifts. Protected release dates require explicit review from a project lead before anything moves.",
    steps: [
      "Open the Timeline or tell me which task deadline should move.",
      "Review which tasks depend on it and whether the target deadline is affected.",
      "Apply the change once you confirm the updated dates.",
    ],
    actionLabel: "Open timeline",
    buildHref: (ws, p) => (p ? `/w/${ws}/projects/${p}/timeline` : `/w/${ws}/projects`),
  },
  {
    id: "project-health",
    feature: "Project health",
    keywords: /\bproject health\b|\bwhat does health mean\b|\bweekly summary\b/i,
    explanation:
      "Project health gives you a quick snapshot of open tasks, active risks, team decisions, and recent activity across your workspace.",
    steps: [
      "Check open risks to see delays waiting for review.",
      "Scan tasks by stage to spot bottlenecks.",
      "Open any activity line to trace who made a change.",
    ],
    actionLabel: "Open project health",
    buildHref: (ws) => `/w/${ws}/health`,
  },
  {
    id: "decisions",
    feature: "Find previous decisions",
    keywords: /\b(previous|past|find|where)\b.*\bdecision|\bdecision register\b|\bwhy did\b/i,
    explanation:
      "Every approved schedule change and key project decision is saved in the project's Decisions tab and the workspace Activity history.",
    steps: [
      "Open your project and select Decisions.",
      "Check Activity history in Settings for the full chronological record.",
    ],
    actionLabel: "Open activity history",
    buildHref: (ws) => `/w/${ws}/settings/audit`,
  },
  {
    id: "invite-team",
    feature: "Invite a teammate",
    keywords: /\binvite\b|\badd\b.*\b(member|teammate|person|colleague)\b/i,
    explanation:
      "In personal workspaces you can invite teammates with a private link or email from the Members tab. Sample workspaces show demo team members.",
    steps: [
      "Switch to your personal workspace or open Members.",
      "Enter your teammate's email address to generate a private invitation link.",
      "Share the link or send the email invitation.",
    ],
    actionLabel: "Open settings",
    buildHref: (ws) => `/w/${ws}/settings`,
  },
  {
    id: "connect-github",
    feature: "Connect GitHub or Calendar",
    keywords: /\bconnect\b.*\b(github|calendar|gmail|email|integration)\b|\bconnected apps\b/i,
    explanation:
      "Connected apps shows your current GitHub, Google Calendar, and file-import connections. You control what gets shared into a project.",
    steps: [
      "Open Settings and select Connected apps.",
      "Review each connection's status and permissions.",
    ],
    actionLabel: "Open connected apps",
    buildHref: (ws) => `/w/${ws}/settings/integrations`,
  },
  {
    id: "this-page",
    feature: "What this page is for",
    keywords: /\bwhat is this page\b|\bwhat can i do here\b|\bhelp me get started\b|\bhow does strata work\b/i,
    explanation:
      "Strata connects your tasks, deadlines, discussions, meetings, and documents in one workspace. When a delay comes up in chat, Strata traces which deadlines are affected and asks a lead to approve before moving anything.",
    steps: [
      "Use Today to see what needs your attention right now.",
      "Use Projects to manage tasks, timelines, plans, and discussions.",
      "Press Ctrl+K to search anything or Ctrl+Shift+K to ask Strata Assistant.",
    ],
    actionLabel: "Take the product tour",
    buildHref: () => `/tour`,
  },
];

export function matchProductGuide(message: string): ProductGuideEntry | null {
  for (const entry of PRODUCT_GUIDES) {
    if (entry.keywords.test(message)) return entry;
  }
  return null;
}
