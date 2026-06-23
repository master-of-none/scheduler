import { z } from "zod";

export const TaskCategorySchema = z.enum([
  "cp4_cpp",
  "d2l_pytorch",
  "job_search",
  "weekend_language",
  "rest",
  "catch_up",
  "future_cuda"
]);

export const TaskStatusSchema = z.enum([
  "planned",
  "started",
  "completed",
  "snoozed",
  "skipped",
  "missed"
]);

export const ProblemPlatformSchema = z.enum([
  "CP4",
  "LeetCode",
  "Codeforces",
  "Custom"
]);

export const ProblemStatusSchema = z.enum([
  "attempted",
  "solved",
  "review_needed"
]);

export const TaskSchema = z.object({
  id: z.string(),
  date: z.string(),
  title: z.string(),
  category: TaskCategorySchema,
  startTime: z.string(),
  endTime: z.string(),
  required: z.boolean(),
  status: TaskStatusSchema.default("planned"),
  snoozeCount: z.number().int().min(0).default(0),
  skipReason: z.string().optional(),
  startedAt: z.string().optional(),
  completedAt: z.string().optional(),
  linkedProblemLogIds: z.array(z.string()).default([]),
  linkedLearningNoteIds: z.array(z.string()).default([]),
  updatedAt: z.string()
});

export const ScheduleTemplateSchema = z.object({
  id: z.string(),
  timezone: z.string().default("Asia/Kolkata"),
  weekdayStudyStart: z.string().default("21:00"),
  weekdayStudyEnd: z.string().default("23:00"),
  weekendLanguageRotation: z.array(z.enum(["Rust", "OCaml", "Zig"])).default([
    "Rust",
    "OCaml",
    "Zig"
  ]),
  notificationLeadMinutes: z.number().int().min(0).max(120).default(10),
  strictness: z.enum(["light", "firm", "hard"]).default("firm"),
  updatedAt: z.string()
});

export const ProblemLogSchema = z.object({
  id: z.string(),
  date: z.string(),
  platform: ProblemPlatformSchema,
  title: z.string().min(1),
  link: z.string().url().optional().or(z.literal("")),
  topicTags: z.array(z.string()).default([]),
  difficulty: z.string().default(""),
  status: ProblemStatusSchema.default("solved"),
  language: z.string().default("C++"),
  approachNotes: z.string().default(""),
  mistakes: z.string().default(""),
  edgeCases: z.string().default(""),
  complexity: z.string().default(""),
  implementationNotes: z.string().default(""),
  linkedTaskId: z.string().optional(),
  updatedAt: z.string()
});

export const LearningNoteSchema = z.object({
  id: z.string(),
  date: z.string(),
  section: z.string().min(1),
  experimentSummary: z.string().default(""),
  implementationNotes: z.string().default(""),
  conceptsLearned: z.string().default(""),
  blockers: z.string().default(""),
  linkedTaskId: z.string().optional(),
  updatedAt: z.string()
});

export const DailyJournalSchema = z.object({
  date: z.string(),
  did: z.string().default(""),
  regret: z.string().default(""),
  blockers: z.string().default(""),
  energy: z.number().int().min(1).max(5).default(3),
  mood: z.number().int().min(1).max(5).default(3),
  tomorrowFocus: z.string().default(""),
  updatedAt: z.string()
});

export const WeeklyReviewSchema = z.object({
  id: z.string(),
  weekStart: z.string(),
  cp4Adherence: z.number().min(0).max(1).default(0),
  d2lAdherence: z.number().min(0).max(1).default(0),
  jobSearchSummary: z.string().default(""),
  repeatedRegrets: z.string().default(""),
  nextWeekAdjustments: z.string().default(""),
  updatedAt: z.string()
});

export const SettingsSchema = z.object({
  apiBaseUrl: z.string().default("http://localhost:4020"),
  alwaysOnTopDuringFocus: z.boolean().default(false),
  defaultSnoozeMinutes: z.number().int().min(1).max(60).default(10),
  maxSnoozesPerTask: z.number().int().min(0).max(10).default(2),
  updatedAt: z.string()
});

export type TaskCategory = z.infer<typeof TaskCategorySchema>;
export type TaskStatus = z.infer<typeof TaskStatusSchema>;
export type Task = z.infer<typeof TaskSchema>;
export type ScheduleTemplate = z.infer<typeof ScheduleTemplateSchema>;
export type ProblemLog = z.infer<typeof ProblemLogSchema>;
export type LearningNote = z.infer<typeof LearningNoteSchema>;
export type DailyJournal = z.infer<typeof DailyJournalSchema>;
export type WeeklyReview = z.infer<typeof WeeklyReviewSchema>;
export type Settings = z.infer<typeof SettingsSchema>;

export type SyncState = {
  template: ScheduleTemplate;
  today: Task[];
  tasks: Task[];
  problemLogs: ProblemLog[];
  learningNotes: LearningNote[];
  dailyJournals: DailyJournal[];
  weeklyReviews: WeeklyReview[];
  settings: Settings;
  serverTime: string;
};
