import "dotenv/config";
import cors from "cors";
import express from "express";
import { z } from "zod";
import {
  DailyJournalSchema,
  LearningNoteSchema,
  ProblemLogSchema,
  ScheduleTemplateSchema,
  SettingsSchema,
  WeeklyReviewSchema
} from "@scheduler/shared";
import { bootstrapUser, login, refreshAccessToken, requireAuth, type AuthRequest } from "./auth.js";
import {
  ensureTasks,
  getSettings,
  getTemplate,
  initDatabase,
  listJson,
  listTasks,
  updateTask,
  upsertDailyJournal,
  upsertLearningNote,
  upsertProblemLog,
  upsertSettings,
  upsertTemplate,
  upsertWeeklyReview
} from "./db.js";

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

const asyncRoute =
  (handler: (req: AuthRequest, res: express.Response) => Promise<void>) =>
  (req: AuthRequest, res: express.Response, next: express.NextFunction) =>
    handler(req, res).catch(next);

const param = (value: string | string[] | undefined) => {
  if (typeof value !== "string") throw new Error("Invalid route parameter");
  return value;
};

app.get("/health", (_req, res) => {
  res.json({ ok: true, serverTime: new Date().toISOString() });
});

app.post(
  "/auth/login",
  asyncRoute(async (req, res) => {
    const body = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
    const tokens = await login(body.email, body.password);
    if (!tokens) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }
    res.json(tokens);
  })
);

app.post(
  "/auth/refresh",
  asyncRoute(async (req, res) => {
    const body = z.object({ refreshToken: z.string().min(1) }).parse(req.body);
    const accessToken = await refreshAccessToken(body.refreshToken);
    if (!accessToken) {
      res.status(401).json({ error: "Invalid refresh token" });
      return;
    }
    res.json({ accessToken });
  })
);

app.get(
  "/sync/state",
  requireAuth,
  asyncRoute(async (req, res) => {
    const userId = req.userId!;
    const template = await getTemplate(userId);
    await ensureTasks(userId, template);
    const tasks = await listTasks(userId);
    const todayKey = new Date().toISOString().slice(0, 10);
    res.json({
      template,
      today: tasks.filter((task) => task.date === todayKey),
      tasks,
      problemLogs: await listJson("problem_logs", userId),
      learningNotes: await listJson("learning_notes", userId),
      dailyJournals: await listJson("daily_journals", userId),
      weeklyReviews: await listJson("weekly_reviews", userId),
      settings: await getSettings(userId),
      serverTime: new Date().toISOString()
    });
  })
);

app.post(
  "/tasks/:id/start",
  requireAuth,
  asyncRoute(async (req, res) => {
    res.json(await updateTask(req.userId!, param(req.params.id), { status: "started", startedAt: new Date().toISOString() }, "start"));
  })
);

app.post(
  "/tasks/:id/complete",
  requireAuth,
  asyncRoute(async (req, res) => {
    const body = z
      .object({
        linkedProblemLogIds: z.array(z.string()).optional(),
        linkedLearningNoteIds: z.array(z.string()).optional()
      })
      .parse(req.body ?? {});
    res.json(
      await updateTask(
        req.userId!,
        param(req.params.id),
        { status: "completed", completedAt: new Date().toISOString(), ...body },
        "complete",
        body
      )
    );
  })
);

app.post(
  "/tasks/:id/snooze",
  requireAuth,
  asyncRoute(async (req, res) => {
    const current = z.object({ snoozeCount: z.number().int().min(0).default(0) }).parse(req.body ?? {});
    res.json(
      await updateTask(req.userId!, param(req.params.id), { status: "snoozed", snoozeCount: current.snoozeCount + 1 }, "snooze", current)
    );
  })
);

app.post(
  "/tasks/:id/skip",
  requireAuth,
  asyncRoute(async (req, res) => {
    const body = z.object({ reason: z.string().min(3) }).parse(req.body);
    res.json(await updateTask(req.userId!, param(req.params.id), { status: "skipped", skipReason: body.reason }, "skip", body));
  })
);

app.post(
  "/problem-logs",
  requireAuth,
  asyncRoute(async (req, res) => {
    const log = ProblemLogSchema.parse(req.body);
    await upsertProblemLog(req.userId!, log);
    res.status(201).json(log);
  })
);

app.put(
  "/problem-logs/:id",
  requireAuth,
  asyncRoute(async (req, res) => {
    const log = ProblemLogSchema.parse({ ...req.body, id: param(req.params.id) });
    await upsertProblemLog(req.userId!, log);
    res.json(log);
  })
);

app.post(
  "/learning-notes",
  requireAuth,
  asyncRoute(async (req, res) => {
    const note = LearningNoteSchema.parse(req.body);
    await upsertLearningNote(req.userId!, note);
    res.status(201).json(note);
  })
);

app.put(
  "/learning-notes/:id",
  requireAuth,
  asyncRoute(async (req, res) => {
    const note = LearningNoteSchema.parse({ ...req.body, id: param(req.params.id) });
    await upsertLearningNote(req.userId!, note);
    res.json(note);
  })
);

app.post(
  "/daily-journals",
  requireAuth,
  asyncRoute(async (req, res) => {
    const journal = DailyJournalSchema.parse(req.body);
    await upsertDailyJournal(req.userId!, journal);
    res.status(201).json(journal);
  })
);

app.put(
  "/daily-journals/:date",
  requireAuth,
  asyncRoute(async (req, res) => {
    const journal = DailyJournalSchema.parse({ ...req.body, date: param(req.params.date) });
    await upsertDailyJournal(req.userId!, journal);
    res.json(journal);
  })
);

app.post(
  "/weekly-review",
  requireAuth,
  asyncRoute(async (req, res) => {
    const review = WeeklyReviewSchema.parse(req.body);
    await upsertWeeklyReview(req.userId!, review);
    res.status(201).json(review);
  })
);

app.put(
  "/schedule/template",
  requireAuth,
  asyncRoute(async (req, res) => {
    const template = ScheduleTemplateSchema.parse(req.body);
    await upsertTemplate(req.userId!, template);
    await ensureTasks(req.userId!, template);
    res.json(template);
  })
);

app.put(
  "/settings",
  requireAuth,
  asyncRoute(async (req, res) => {
    const settings = SettingsSchema.parse(req.body);
    await upsertSettings(req.userId!, settings);
    res.json(settings);
  })
);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof z.ZodError) {
    res.status(400).json({ error: "Validation failed", details: err.flatten() });
    return;
  }
  console.error(err);
  res.status(500).json({ error: err instanceof Error ? err.message : "Internal server error" });
});

const port = Number(process.env.API_PORT ?? 4020);

await initDatabase();
await bootstrapUser();
app.listen(port, () => {
  console.log(`Scheduler API listening on ${port}`);
});
