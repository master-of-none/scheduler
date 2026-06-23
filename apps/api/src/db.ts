import pg from "pg";
import {
  defaultScheduleTemplate,
  generateTasksForRange,
  type DailyJournal,
  type LearningNote,
  type ProblemLog,
  type ScheduleTemplate,
  type Settings,
  type Task,
  type WeeklyReview
} from "@scheduler/shared";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL ?? "postgres://scheduler:scheduler@localhost:5432/scheduler"
});

export async function initDatabase() {
  await pool.query(`
    create table if not exists users (
      id uuid primary key default gen_random_uuid(),
      email text unique not null,
      password_hash text not null,
      created_at timestamptz not null default now()
    );

    create table if not exists sessions (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null references users(id) on delete cascade,
      refresh_token_hash text not null,
      expires_at timestamptz not null,
      created_at timestamptz not null default now()
    );

    create table if not exists schedule_templates (
      user_id uuid primary key references users(id) on delete cascade,
      data jsonb not null,
      updated_at timestamptz not null default now()
    );

    create table if not exists daily_tasks (
      id text not null,
      user_id uuid not null references users(id) on delete cascade,
      date text not null,
      data jsonb not null,
      updated_at timestamptz not null default now(),
      primary key (user_id, id)
    );

    create table if not exists task_events (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null references users(id) on delete cascade,
      task_id text not null,
      event_type text not null,
      payload jsonb not null default '{}',
      created_at timestamptz not null default now()
    );

    create table if not exists problem_logs (
      id text not null,
      user_id uuid not null references users(id) on delete cascade,
      date text not null,
      data jsonb not null,
      updated_at timestamptz not null default now(),
      primary key (user_id, id)
    );

    create table if not exists learning_notes (
      id text not null,
      user_id uuid not null references users(id) on delete cascade,
      date text not null,
      data jsonb not null,
      updated_at timestamptz not null default now(),
      primary key (user_id, id)
    );

    create table if not exists daily_journals (
      user_id uuid not null references users(id) on delete cascade,
      date text not null,
      data jsonb not null,
      updated_at timestamptz not null default now(),
      primary key (user_id, date)
    );

    create table if not exists weekly_reviews (
      id text not null,
      user_id uuid not null references users(id) on delete cascade,
      week_start text not null,
      data jsonb not null,
      updated_at timestamptz not null default now(),
      primary key (user_id, id)
    );

    create table if not exists settings (
      user_id uuid primary key references users(id) on delete cascade,
      data jsonb not null,
      updated_at timestamptz not null default now()
    );
  `);
}

export async function getTemplate(userId: string): Promise<ScheduleTemplate> {
  const result = await pool.query("select data from schedule_templates where user_id = $1", [userId]);
  if (result.rowCount) return result.rows[0].data;

  const template = defaultScheduleTemplate();
  await pool.query("insert into schedule_templates (user_id, data) values ($1, $2)", [userId, template]);
  return template;
}

export async function upsertTemplate(userId: string, template: ScheduleTemplate) {
  await pool.query(
    `insert into schedule_templates (user_id, data, updated_at)
     values ($1, $2, now())
     on conflict (user_id) do update set data = excluded.data, updated_at = now()`,
    [userId, template]
  );
}

export async function ensureTasks(userId: string, template: ScheduleTemplate, start = new Date()) {
  const tasks = generateTasksForRange(start, 21, template);
  for (const task of tasks) {
    await pool.query(
      `insert into daily_tasks (id, user_id, date, data, updated_at)
       values ($1, $2, $3, $4, now())
       on conflict (user_id, id) do nothing`,
      [task.id, userId, task.date, task]
    );
  }
}

export async function listJson<T>(table: string, userId: string): Promise<T[]> {
  const result = await pool.query(`select data from ${table} where user_id = $1 order by updated_at desc`, [userId]);
  return result.rows.map((row) => row.data as T);
}

export async function listTasks(userId: string): Promise<Task[]> {
  const result = await pool.query("select data from daily_tasks where user_id = $1 order by date, (data->>'startTime')", [userId]);
  return result.rows.map((row) => row.data as Task);
}

export async function updateTask(userId: string, taskId: string, update: Partial<Task>, eventType: string, payload = {}) {
  const result = await pool.query("select data from daily_tasks where user_id = $1 and id = $2", [userId, taskId]);
  if (!result.rowCount) throw new Error("Task not found");
  const task = { ...(result.rows[0].data as Task), ...update, updatedAt: new Date().toISOString() };
  await pool.query("update daily_tasks set data = $1, updated_at = now() where user_id = $2 and id = $3", [task, userId, taskId]);
  await pool.query("insert into task_events (user_id, task_id, event_type, payload) values ($1, $2, $3, $4)", [
    userId,
    taskId,
    eventType,
    payload
  ]);
  return task;
}

export async function upsertProblemLog(userId: string, log: ProblemLog) {
  await pool.query(
    `insert into problem_logs (id, user_id, date, data, updated_at)
     values ($1, $2, $3, $4, now())
     on conflict (user_id, id) do update set date = excluded.date, data = excluded.data, updated_at = now()`,
    [log.id, userId, log.date, log]
  );
}

export async function upsertLearningNote(userId: string, note: LearningNote) {
  await pool.query(
    `insert into learning_notes (id, user_id, date, data, updated_at)
     values ($1, $2, $3, $4, now())
     on conflict (user_id, id) do update set date = excluded.date, data = excluded.data, updated_at = now()`,
    [note.id, userId, note.date, note]
  );
}

export async function upsertDailyJournal(userId: string, journal: DailyJournal) {
  await pool.query(
    `insert into daily_journals (user_id, date, data, updated_at)
     values ($1, $2, $3, now())
     on conflict (user_id, date) do update set data = excluded.data, updated_at = now()`,
    [userId, journal.date, journal]
  );
}

export async function upsertWeeklyReview(userId: string, review: WeeklyReview) {
  await pool.query(
    `insert into weekly_reviews (id, user_id, week_start, data, updated_at)
     values ($1, $2, $3, $4, now())
     on conflict (user_id, id) do update set week_start = excluded.week_start, data = excluded.data, updated_at = now()`,
    [review.id, userId, review.weekStart, review]
  );
}

export async function getSettings(userId: string): Promise<Settings> {
  const result = await pool.query("select data from settings where user_id = $1", [userId]);
  if (result.rowCount) return result.rows[0].data;
  const settings: Settings = {
    apiBaseUrl: process.env.PUBLIC_API_BASE_URL ?? "http://localhost:4020",
    alwaysOnTopDuringFocus: false,
    defaultSnoozeMinutes: 10,
    maxSnoozesPerTask: 2,
    updatedAt: new Date().toISOString()
  };
  await pool.query("insert into settings (user_id, data) values ($1, $2)", [userId, settings]);
  return settings;
}

export async function upsertSettings(userId: string, settings: Settings) {
  await pool.query(
    `insert into settings (user_id, data, updated_at)
     values ($1, $2, now())
     on conflict (user_id) do update set data = excluded.data, updated_at = now()`,
    [userId, settings]
  );
}
