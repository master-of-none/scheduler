import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  Brain,
  CalendarDays,
  CheckCircle2,
  Clock,
  CloudOff,
  FileText,
  RefreshCw,
  SkipForward,
  Target
} from "lucide-react";
import {
  adherence,
  currentWeekStart,
  getCurrentTask,
  markMissedTasks,
  type DailyJournal,
  type LearningNote,
  type ProblemLog,
  type SyncState,
  type Task,
  type WeeklyReview
} from "@scheduler/shared";
import "./styles.css";

const todayKey = () => new Date().toISOString().slice(0, 10);
const uid = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;
const nowIso = () => new Date().toISOString();

function Login({ onLogin }: { onLogin: () => void }) {
  const [apiBaseUrl, setApiBaseUrl] = useState(import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4020");
  const [email, setEmail] = useState("kishan@example.com");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await window.scheduler.login({ apiBaseUrl, email, password });
      onLogin();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    }
  }

  return (
    <main className="login-shell">
      <form className="login-panel" onSubmit={submit}>
        <Target size={34} />
        <h1>Schedule Enforcer</h1>
        <p>Connect to your VPS sync API.</p>
        <label>
          API URL
          <input value={apiBaseUrl} onChange={(event) => setApiBaseUrl(event.target.value)} />
        </label>
        <label>
          Email
          <input value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        {error && <div className="error">{error}</div>}
        <button className="primary" type="submit">Login</button>
      </form>
    </main>
  );
}

function TaskPill({ task }: { task: Task }) {
  return <span className={`pill ${task.status}`}>{task.status}</span>;
}

function TodayPanel({
  state,
  onMutate
}: {
  state: SyncState;
  onMutate: (path: string, method: "POST" | "PUT", body: unknown) => Promise<void>;
}) {
  const tasks = markMissedTasks(state.today);
  const current = getCurrentTask(tasks) ?? tasks.find((task) => ["planned", "snoozed", "started"].includes(task.status));
  const next = tasks.find((task) => task.status === "planned" && task.id !== current?.id);
  const completed = tasks.filter((task) => task.status === "completed").length;
  const [skipReason, setSkipReason] = useState("");

  async function complete(task: Task) {
    await onMutate(`/tasks/${task.id}/complete`, "POST", {
      linkedProblemLogIds: task.linkedProblemLogIds,
      linkedLearningNoteIds: task.linkedLearningNoteIds
    });
  }

  return (
    <section className="panel today">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">Today</span>
          <h2>{completed}/{tasks.length} blocks complete</h2>
        </div>
        <CalendarDays />
      </div>

      {current ? (
        <div className="current-task">
          <div>
            <span className="eyebrow">Current focus</span>
            <h3>{current.title}</h3>
            <p>{current.startTime} - {current.endTime}</p>
          </div>
          <TaskPill task={current} />
          <div className="actions">
            <button onClick={() => onMutate(`/tasks/${current.id}/start`, "POST", {})}>
              <Clock size={16} /> Start
            </button>
            <button className="primary" onClick={() => complete(current)}>
              <CheckCircle2 size={16} /> Complete
            </button>
            <button onClick={() => onMutate(`/tasks/${current.id}/snooze`, "POST", { snoozeCount: current.snoozeCount })}>
              <RefreshCw size={16} /> Snooze
            </button>
          </div>
          <div className="skip-row">
            <input
              placeholder="Reason required before skipping"
              value={skipReason}
              onChange={(event) => setSkipReason(event.target.value)}
            />
            <button
              disabled={skipReason.trim().length < 3}
              onClick={() => onMutate(`/tasks/${current.id}/skip`, "POST", { reason: skipReason })}
            >
              <SkipForward size={16} /> Skip
            </button>
          </div>
        </div>
      ) : (
        <div className="empty">No active task right now.</div>
      )}

      {next && <div className="next-task">Next: {next.title} at {next.startTime}</div>}

      <div className="timeline">
        {tasks.map((task) => (
          <div className="timeline-row" key={task.id}>
            <span>{task.startTime}</span>
            <strong>{task.title}</strong>
            <TaskPill task={task} />
          </div>
        ))}
      </div>
    </section>
  );
}

function ProblemLogForm({ currentTask, onSave }: { currentTask?: Task; onSave: (log: ProblemLog) => Promise<void> }) {
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState<ProblemLog["platform"]>("CP4");
  const [tags, setTags] = useState("");
  const [approachNotes, setApproachNotes] = useState("");
  const [mistakes, setMistakes] = useState("");
  const [complexity, setComplexity] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const log: ProblemLog = {
      id: uid("problem"),
      date: todayKey(),
      platform,
      title,
      link: "",
      topicTags: tags.split(",").map((tag) => tag.trim()).filter(Boolean),
      difficulty: "",
      status: "solved",
      language: "C++",
      approachNotes,
      mistakes,
      edgeCases: "",
      complexity,
      implementationNotes: "",
      linkedTaskId: currentTask?.id,
      updatedAt: nowIso()
    };
    await onSave(log);
    setTitle("");
    setTags("");
    setApproachNotes("");
    setMistakes("");
    setComplexity("");
  }

  return (
    <form className="panel form-panel" onSubmit={submit}>
      <div className="panel-heading">
        <div>
          <span className="eyebrow">CP4 / LeetCode</span>
          <h2>Problem log</h2>
        </div>
        <BookOpen />
      </div>
      <div className="grid two">
        <label>Platform
          <select value={platform} onChange={(event) => setPlatform(event.target.value as ProblemLog["platform"])}>
            <option>CP4</option>
            <option>LeetCode</option>
            <option>Codeforces</option>
            <option>Custom</option>
          </select>
        </label>
        <label>Problem title
          <input required value={title} onChange={(event) => setTitle(event.target.value)} />
        </label>
      </div>
      <label>Topic tags
        <input placeholder="binary search, trees, dp" value={tags} onChange={(event) => setTags(event.target.value)} />
      </label>
      <label>Approach
        <textarea value={approachNotes} onChange={(event) => setApproachNotes(event.target.value)} />
      </label>
      <label>Mistakes / regrets
        <textarea value={mistakes} onChange={(event) => setMistakes(event.target.value)} />
      </label>
      <label>Complexity
        <input value={complexity} onChange={(event) => setComplexity(event.target.value)} />
      </label>
      <button className="primary" type="submit">Save problem note</button>
    </form>
  );
}

function LearningNoteForm({ currentTask, onSave }: { currentTask?: Task; onSave: (note: LearningNote) => Promise<void> }) {
  const [section, setSection] = useState("");
  const [conceptsLearned, setConceptsLearned] = useState("");
  const [implementationNotes, setImplementationNotes] = useState("");
  const [blockers, setBlockers] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const note: LearningNote = {
      id: uid("learning"),
      date: todayKey(),
      section,
      experimentSummary: "",
      implementationNotes,
      conceptsLearned,
      blockers,
      linkedTaskId: currentTask?.id,
      updatedAt: nowIso()
    };
    await onSave(note);
    setSection("");
    setConceptsLearned("");
    setImplementationNotes("");
    setBlockers("");
  }

  return (
    <form className="panel form-panel" onSubmit={submit}>
      <div className="panel-heading">
        <div>
          <span className="eyebrow">D2L / PyTorch</span>
          <h2>Learning note</h2>
        </div>
        <Brain />
      </div>
      <label>Section or chapter
        <input required value={section} onChange={(event) => setSection(event.target.value)} />
      </label>
      <label>Concepts learned
        <textarea value={conceptsLearned} onChange={(event) => setConceptsLearned(event.target.value)} />
      </label>
      <label>Implementation notes
        <textarea value={implementationNotes} onChange={(event) => setImplementationNotes(event.target.value)} />
      </label>
      <label>Blockers
        <textarea value={blockers} onChange={(event) => setBlockers(event.target.value)} />
      </label>
      <button className="primary" type="submit">Save learning note</button>
    </form>
  );
}

function JournalPanel({ state, onSave }: { state: SyncState; onSave: (journal: DailyJournal) => Promise<void> }) {
  const existing = state.dailyJournals.find((journal) => journal.date === todayKey());
  const [journal, setJournal] = useState<DailyJournal>(
    existing ?? {
      date: todayKey(),
      did: "",
      regret: "",
      blockers: "",
      energy: 3,
      mood: 3,
      tomorrowFocus: "",
      updatedAt: nowIso()
    }
  );

  const summary = useMemo(() => {
    const solvedToday = state.problemLogs.filter((log) => log.date === todayKey()).length;
    const done = state.today.filter((task) => task.status === "completed").map((task) => task.title).join(", ") || "none yet";
    return `Completed: ${done}. Problems logged today: ${solvedToday}.`;
  }, [state]);

  return (
    <section className="panel form-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">Reflection</span>
          <h2>Daily journal</h2>
        </div>
        <FileText />
      </div>
      <div className="summary-box">{summary}</div>
      <label>What I did
        <textarea value={journal.did} onChange={(event) => setJournal({ ...journal, did: event.target.value })} />
      </label>
      <label>What I regret
        <textarea value={journal.regret} onChange={(event) => setJournal({ ...journal, regret: event.target.value })} />
      </label>
      <label>Blockers
        <textarea value={journal.blockers} onChange={(event) => setJournal({ ...journal, blockers: event.target.value })} />
      </label>
      <div className="grid two">
        <label>Energy
          <input type="number" min={1} max={5} value={journal.energy} onChange={(event) => setJournal({ ...journal, energy: Number(event.target.value) })} />
        </label>
        <label>Mood
          <input type="number" min={1} max={5} value={journal.mood} onChange={(event) => setJournal({ ...journal, mood: Number(event.target.value) })} />
        </label>
      </div>
      <label>Tomorrow focus
        <input value={journal.tomorrowFocus} onChange={(event) => setJournal({ ...journal, tomorrowFocus: event.target.value })} />
      </label>
      <button className="primary" onClick={() => onSave({ ...journal, updatedAt: nowIso() })}>Save journal</button>
    </section>
  );
}

function WeeklyPanel({ state, onSave }: { state: SyncState; onSave: (review: WeeklyReview) => Promise<void> }) {
  const weekStart = currentWeekStart();
  const [notes, setNotes] = useState("");
  const cp4 = adherence(state.tasks, "cp4_cpp");
  const d2l = adherence(state.tasks, "d2l_pytorch");

  async function save() {
    await onSave({
      id: `review-${weekStart}`,
      weekStart,
      cp4Adherence: cp4,
      d2lAdherence: d2l,
      jobSearchSummary: notes,
      repeatedRegrets: state.dailyJournals.map((journal) => journal.regret).filter(Boolean).slice(0, 5).join("\n"),
      nextWeekAdjustments: "",
      updatedAt: nowIso()
    });
    setNotes("");
  }

  return (
    <section className="panel form-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">Weekly review</span>
          <h2>Adherence and job search</h2>
        </div>
        <Target />
      </div>
      <div className="metrics">
        <div><strong>{Math.round(cp4 * 100)}%</strong><span>CP4</span></div>
        <div><strong>{Math.round(d2l * 100)}%</strong><span>D2L</span></div>
        <div><strong>{state.problemLogs.length}</strong><span>Problems</span></div>
      </div>
      <label>Job-search summary
        <textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
      </label>
      <button onClick={save}>Save weekly review</button>
    </section>
  );
}

function App() {
  const [state, setState] = useState<SyncState>();
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const result = await window.scheduler.syncState();
    setState(result.state);
    setOffline(result.offline);
    setError(result.error ?? "");
  }

  async function mutate(path: string, method: "POST" | "PUT", body: unknown) {
    await window.scheduler.mutate({ path, method, body });
    await load();
  }

  useEffect(() => {
    void load();
  }, []);

  if (!state) return <Login onLogin={load} />;

  const currentTask = getCurrentTask(state.today) ?? state.today.find((task) => ["planned", "started", "snoozed"].includes(task.status));

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <span className="eyebrow">Desktop sync app</span>
          <h1>Schedule Enforcer</h1>
        </div>
        <div className="top-actions">
          {offline && <span className="offline"><CloudOff size={16} /> Offline cache</span>}
          {error && <span className="muted">{error}</span>}
          <button onClick={load}><RefreshCw size={16} /> Sync</button>
        </div>
      </header>

      <div className="layout">
        <div className="left-column">
          <TodayPanel state={state} onMutate={mutate} />
          <WeeklyPanel
            state={state}
            onSave={(review) => mutate("/weekly-review", "POST", review)}
          />
        </div>
        <div className="right-column">
          <ProblemLogForm
            currentTask={currentTask?.category === "cp4_cpp" ? currentTask : undefined}
            onSave={(log) => mutate("/problem-logs", "POST", log)}
          />
          <LearningNoteForm
            currentTask={currentTask?.category === "d2l_pytorch" ? currentTask : undefined}
            onSave={(note) => mutate("/learning-notes", "POST", note)}
          />
          <JournalPanel
            state={state}
            onSave={(journal) => mutate(`/daily-journals/${journal.date}`, "PUT", journal)}
          />
        </div>
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
