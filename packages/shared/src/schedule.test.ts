import { describe, expect, it } from "vitest";
import { defaultScheduleTemplate, generateTasksForDate, getCurrentTask, markMissedTasks } from "./schedule.js";

describe("schedule generation", () => {
  it("creates weekday CP4 and D2L evening blocks", () => {
    const tasks = generateTasksForDate(new Date("2026-06-23T12:00:00"), defaultScheduleTemplate());
    expect(tasks.map((task) => task.title)).toEqual(["CP4 / LeetCode in C++", "D2L / PyTorch"]);
  });

  it("finds current task by local clock", () => {
    const tasks = generateTasksForDate(new Date("2026-06-23T12:00:00"), defaultScheduleTemplate());
    expect(getCurrentTask(tasks, new Date("2026-06-23T21:30:00"))?.category).toBe("cp4_cpp");
  });

  it("marks overdue required planned tasks as missed", () => {
    const tasks = generateTasksForDate(new Date("2026-06-23T12:00:00"), defaultScheduleTemplate());
    expect(markMissedTasks(tasks, new Date("2026-06-24T00:00:00"))[0]?.status).toBe("missed");
  });
});
