import { addDays, format, isAfter, isBefore, parseISO, startOfWeek } from "date-fns";
import type { ScheduleTemplate, Task } from "./types.js";

const nowIso = () => new Date().toISOString();
const dayKey = (date: Date) => format(date, "yyyy-MM-dd");

export const defaultScheduleTemplate = (): ScheduleTemplate => ({
  id: "default",
  timezone: "Asia/Kolkata",
  weekdayStudyStart: "21:00",
  weekdayStudyEnd: "23:00",
  weekendLanguageRotation: ["Rust", "OCaml", "Zig"],
  notificationLeadMinutes: 10,
  strictness: "firm",
  updatedAt: nowIso()
});

export function generateTasksForDate(date: Date, template: ScheduleTemplate): Task[] {
  const dateKey = dayKey(date);
  const weekday = date.getDay();
  const updatedAt = nowIso();
  const task = (
    idPart: string,
    title: string,
    category: Task["category"],
    startTime: string,
    endTime: string,
    required: boolean
  ): Task => ({
    id: `${dateKey}-${idPart}`,
    date: dateKey,
    title,
    category,
    startTime,
    endTime,
    required,
    status: "planned",
    snoozeCount: 0,
    linkedProblemLogIds: [],
    linkedLearningNoteIds: [],
    updatedAt
  });

  if (weekday >= 1 && weekday <= 4) {
    return [
      task("cp4", "CP4 / LeetCode in C++", "cp4_cpp", "21:00", "22:00", true),
      task("d2l", "D2L / PyTorch", "d2l_pytorch", "22:00", "23:00", true)
    ];
  }

  if (weekday === 5) {
    return [
      task("catch-up", "Rest or catch-up", "catch_up", "21:00", "22:00", false)
    ];
  }

  if (weekday === 6) {
    return [
      task("d2l-project", "D2L project work", "d2l_pytorch", "15:00", "17:00", true),
      task("cp4-maintenance", "CP4 maintenance", "cp4_cpp", "18:00", "19:00", true)
    ];
  }

  const weekNumber = Number(format(date, "w"));
  const language = template.weekendLanguageRotation[weekNumber % template.weekendLanguageRotation.length] ?? "Rust";
  return [
    task("weekly-review", "Weekly planning and job-search review", "job_search", "16:00", "17:00", true),
    task("language", `${language} exploration`, "weekend_language", "18:00", "19:30", false)
  ];
}

export function generateTasksForRange(start: Date, days: number, template: ScheduleTemplate): Task[] {
  return Array.from({ length: days }, (_, index) => generateTasksForDate(addDays(start, index), template)).flat();
}

export function taskDateTime(task: Pick<Task, "date" | "startTime" | "endTime">, edge: "start" | "end"): Date {
  const time = edge === "start" ? task.startTime : task.endTime;
  return parseISO(`${task.date}T${time}:00`);
}

export function getCurrentTask(tasks: Task[], at = new Date()): Task | undefined {
  return tasks.find((task) => {
    const start = taskDateTime(task, "start");
    const end = taskDateTime(task, "end");
    return (isAfter(at, start) || at.getTime() === start.getTime()) && isBefore(at, end);
  });
}

export function markMissedTasks(tasks: Task[], at = new Date()): Task[] {
  return tasks.map((task) => {
    const end = taskDateTime(task, "end");
    if (task.required && task.status === "planned" && isAfter(at, end)) {
      return { ...task, status: "missed", updatedAt: nowIso() };
    }
    return task;
  });
}

export function adherence(tasks: Task[], category: Task["category"]): number {
  const required = tasks.filter((task) => task.required && task.category === category);
  if (required.length === 0) return 0;
  return required.filter((task) => task.status === "completed").length / required.length;
}

export function currentWeekStart(date = new Date()): string {
  return dayKey(startOfWeek(date, { weekStartsOn: 1 }));
}
