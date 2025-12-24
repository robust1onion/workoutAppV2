// src/ui/logPanel.js
import { workoutLogs, logState, saveLogs } from "../state.js";
import { files } from "../state.js";

/* ---------- Date helpers ---------- */
function dateKey(date) {
  return date.toISOString().split("T")[0];
}

function prettyDate(date) {
  return date.toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/* ---------- Debounced autosave + status ---------- */
let saveTimer = null;
let saveState = "saved"; // "saved" | "saving"

function setSaveState(next) {
  saveState = next;
  const el = document.querySelector("#logSaveState");
  if (el) el.textContent = saveState === "saving" ? "Saving…" : "Saved";
}

function requestSave() {
  setSaveState("saving");
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveLogs();
    setSaveState("saved");
  }, 300);
}

/* ---------- Undo toast ---------- */
let undoTimer = null;
let undoFn = null;

function showUndoToast(message, onUndo) {
  // cancel previous toast
  if (undoTimer) clearTimeout(undoTimer);
  undoFn = onUndo;

  // remove existing
  document.querySelector(".log-toast")?.remove();

  const root = document.getElementById("bottomAppContainer");
  if (!root) return;

  const toast = document.createElement("div");
  toast.className = "log-toast";
  toast.innerHTML = `
    <div class="msg">${message}</div>
    <div class="actions">
      <button class="undo">Undo</button>
    </div>
  `;

  toast.querySelector(".undo").onclick = () => {
    if (undoTimer) clearTimeout(undoTimer);
    try {
      undoFn?.();
    } finally {
      undoFn = null;
      toast.remove();
    }
  };

  root.appendChild(toast);

  // auto-dismiss after 5s
  undoTimer = setTimeout(() => {
    toast.remove();
    undoFn = null;
  }, 5000);
}

/* ---------- Navigation ---------- */
function shiftDays(n) {
  logState.currentDate.setDate(logState.currentDate.getDate() + n);
  saveLogs(); // persist current date immediately
  renderLogPanel();
}

function goToToday() {
  logState.currentDate = new Date();
  saveLogs();
  renderLogPanel();
}

function goToLastSameWorkout() {
  const todayKey = dateKey(logState.currentDate);
  const currentLog = workoutLogs[todayKey];
  if (!currentLog) return alert("No workout today to match.");

  const entries = Object.entries(workoutLogs)
    .filter(([k, v]) => k < todayKey && v?.workoutName === currentLog.workoutName)
    .sort((a, b) => b[0].localeCompare(a[0]));

  if (entries.length) {
    logState.currentDate = new Date(entries[0][0]);
    saveLogs();
    renderLogPanel();
  } else {
    alert("No previous matching workout found.");
  }
}

/* ---------- Workout lookup ---------- */
function getAllWorkouts() {
  const result = [];
  function walk(folder) {
    folder.children?.forEach((child) => {
      if (child.type === "file") result.push(child);
      if (child.type === "folder") walk(child);
    });
  }
  walk(files);
  return result;
}

/* ---------- Log creation (keeps headers visible) ---------- */
function workoutToLogItems(workout) {
  const items = [];

  (workout.exercises || []).forEach((item) => {
    if (item.type === "Header") {
      items.push({ type: "Header", name: item.name });
      (item.children || []).forEach((ch) => {
        if (ch.type === "Exercise") {
          items.push({
            type: "Exercise",
            name: ch.name,
            sets: (ch.sets || [{}, {}, {}]).map(() => ({
              weight: "",
              reps: "",
              seconds: "",
              notes: "",
            })),
          });
        }
      });
    }

    if (item.type === "Exercise") {
      items.push({
        type: "Exercise",
        name: item.name,
        sets: (item.sets || [{}, {}, {}]).map(() => ({
          weight: "",
          reps: "",
          seconds: "",
          notes: "",
        })),
      });
    }
  });

  return items;
}

function createLogFromWorkout(workout) {
  return {
    workoutName: workout.name,
    items: workoutToLogItems(workout),
  };
}

// Back-compat: older logs stored `exercises: [...]`
function normalizeLog(log) {
  if (!log) return null;
  if (Array.isArray(log.items)) return log;

  if (Array.isArray(log.exercises)) {
    return {
      workoutName: log.workoutName || "Workout",
      items: log.exercises.map((ex) => ({
        type: "Exercise",
        name: ex.name,
        sets: Array.isArray(ex.sets) ? ex.sets : [],
      })),
    };
  }
  return log;
}

/* ---------- Render ---------- */
export function renderLogPanel() {
  const root = document.getElementById("bottomAppContainer");
  root.innerHTML = "";

  const key = dateKey(logState.currentDate);
  const rawLog = workoutLogs[key];
  const log = normalizeLog(rawLog);

  // Shell header
  const shellHeader = document.createElement("div");
  shellHeader.className = "log-shell-header";
  shellHeader.innerHTML = `
    <div class="log-shell-title">
      <h3>Workout Log</h3>
      <span id="logSaveState" class="log-save-state">${saveState === "saving" ? "Saving…" : "Saved"}</span>
    </div>
  `;
  root.appendChild(shellHeader);

  // Navigation header
  const header = document.createElement("div");
  header.className = "log-header";
  header.innerHTML = `
    <button class="rp-btn rp-btn-ghost" data-action="week-back">◀◀</button>
    <button class="rp-btn rp-btn-ghost" data-action="day-back">◀</button>
    <strong>${prettyDate(logState.currentDate)}</strong>
    <button class="rp-btn rp-btn-ghost" data-action="day-forward">▶</button>
    <button class="rp-btn rp-btn-ghost" data-action="week-forward">▶▶</button>

    <span class="log-header-spacer"></span>

    <button class="rp-btn" data-action="today">Today</button>
    <button class="rp-btn rp-btn-ghost" data-action="last-same">Last same workout</button>
    <button class="rp-btn rp-btn-danger" data-action="clear-day">Clear day</button>
  `;
  root.appendChild(header);

  // Controls row
  const controls = document.createElement("div");
  controls.className = "log-controls";

  const workoutSelect = document.createElement("select");
  workoutSelect.className = "rp-input log-select";
  workoutSelect.innerHTML = `<option value="">Load workout…</option>`;

  getAllWorkouts().forEach((w) => {
    const opt = document.createElement("option");
    opt.value = w.name;
    opt.textContent = w.name;
    workoutSelect.appendChild(opt);
  });

  workoutSelect.onchange = () => {
    const workout = getAllWorkouts().find((w) => w.name === workoutSelect.value);
    if (!workout) return;

    workoutLogs[key] = createLogFromWorkout(workout);
    requestSave();
    renderLogPanel();
  };

  const exportBtn = document.createElement("button");
  exportBtn.className = "rp-btn rp-btn-ghost";
  exportBtn.textContent = "Export this day (JSON)";
  exportBtn.onclick = () => {
    const blob = new Blob([JSON.stringify({ date: key, log: workoutLogs[key] || null }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `workout-log-${key}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  controls.appendChild(workoutSelect);
  controls.appendChild(exportBtn);
  root.appendChild(controls);

  // Body
  const body = document.createElement("div");
  body.className = "log-body";
  root.appendChild(body);

  if (!log) {
    body.innerHTML = `
      <div class="log-empty">
        <em>No workout logged for this day.</em>
        <div class="log-empty-hint">Use “Load workout…” to generate a log from one of your templates.</div>
      </div>
    `;
  } else {
    // Single-workout-per-day: show as plain heading (not a "card")
    const title = document.createElement("div");
    title.className = "log-workout-title";
    title.innerHTML = `<h4>${log.workoutName}</h4>`;
    body.appendChild(title);

    // Render items (Headers + Exercises)
    log.items.forEach((it, itemIndex) => {
      if (it.type === "Header") {
        const h = document.createElement("div");
        h.className = "log-section-header";
        h.innerHTML = `<span>${it.name}</span>`;
        body.appendChild(h);
        return;
      }

      if (it.type !== "Exercise") return;

      const ex = it;

      const card = document.createElement("div");
      card.className = "log-exercise-card";

      const top = document.createElement("div");
      top.className = "log-exercise-top";
      top.innerHTML = `
        <div class="log-exercise-name">
          <strong>${ex.name || "Exercise"}</strong>
          <span class="log-exercise-sub">Track your sets below</span>
        </div>
        <div class="log-exercise-actions">
          <button class="rp-btn rp-btn-ghost" data-action="add-set" data-item="${itemIndex}">+ Set</button>
          <button class="rp-btn rp-btn-danger" data-action="remove-ex" data-item="${itemIndex}">Remove</button>
        </div>
      `;
      card.appendChild(top);

      const table = document.createElement("div");
      table.className = "log-sets";

      const head = document.createElement("div");
      head.className = "log-set-row log-set-head";
      head.innerHTML = `
        <div>#</div>
        <div>kg</div>
        <div>reps</div>
        <div>seconds</div>
        <div>notes</div>
        <div></div>
      `;
      table.appendChild(head);

      ex.sets.forEach((set, setIndex) => {
        const row = document.createElement("div");
        row.className = "log-set-row";

        const idx = document.createElement("div");
        idx.className = "log-cell-muted";
        idx.textContent = String(setIndex + 1);

        const w = document.createElement("input");
        w.className = "rp-input";
        w.placeholder = "kg";
        w.value = set.weight ?? "";
        w.oninput = () => {
          set.weight = w.value;
          requestSave();
        };

        const r = document.createElement("input");
        r.className = "rp-input";
        r.placeholder = "reps";
        r.value = set.reps ?? "";
        r.oninput = () => {
          set.reps = r.value;
          requestSave();
        };

        const s = document.createElement("input");
        s.className = "rp-input";
        s.placeholder = "sec";
        s.value = set.seconds ?? "";
        s.oninput = () => {
          set.seconds = s.value;
          requestSave();
        };

        const n = document.createElement("input");
        n.className = "rp-input";
        n.placeholder = "notes";
        n.value = set.notes ?? "";
        n.oninput = () => {
          set.notes = n.value;
          requestSave();
        };

        const del = document.createElement("button");
        // your compact “×” button class
        del.className = "rp-btn-smaller";
        del.textContent = "×";
        del.title = "Delete set";
        del.onclick = () => {
          const removedSet = ex.sets.splice(setIndex, 1)[0];
          requestSave();
          renderLogPanel();

          showUndoToast("Set deleted.", () => {
            // re-read current log (in case date changed) and re-insert safely
            const curr = normalizeLog(workoutLogs[key]);
            if (!curr?.items?.[itemIndex] || curr.items[itemIndex].type !== "Exercise") return;
            curr.items[itemIndex].sets.splice(setIndex, 0, removedSet);
            workoutLogs[key] = curr;
            requestSave();
            renderLogPanel();
          });
        };

        row.appendChild(idx);
        row.appendChild(w);
        row.appendChild(r);
        row.appendChild(s);
        row.appendChild(n);
        row.appendChild(del);

        table.appendChild(row);
      });

      card.appendChild(table);
      body.appendChild(card);
    });
  }

  // Button actions (nav + clear + add/remove)
  root.querySelectorAll("button[data-action]").forEach((btn) => {
    btn.onclick = () => {
      const action = btn.dataset.action;

      switch (action) {
        case "day-back":
          shiftDays(-1);
          break;
        case "day-forward":
          shiftDays(1);
          break;
        case "week-back":
          shiftDays(-7);
          break;
        case "week-forward":
          shiftDays(7);
          break;
        case "today":
          goToToday();
          break;
        case "last-same":
          goToLastSameWorkout();
          break;

        case "clear-day": {
          const prev = workoutLogs[key];
          if (!prev) return;

          delete workoutLogs[key];
          requestSave();
          renderLogPanel();

          showUndoToast("Day cleared.", () => {
            workoutLogs[key] = prev;
            requestSave();
            renderLogPanel();
          });
          break;
        }

        case "add-set": {
          const itemIndex = Number(btn.dataset.item);
          const logObj = normalizeLog(workoutLogs[key]);
          if (!logObj?.items?.[itemIndex] || logObj.items[itemIndex].type !== "Exercise") return;

          logObj.items[itemIndex].sets.push({ weight: "", reps: "", seconds: "", notes: "" });
          workoutLogs[key] = logObj;

          requestSave();
          renderLogPanel();
          break;
        }

        case "remove-ex": {
          const itemIndex = Number(btn.dataset.item);
          const logObj = normalizeLog(workoutLogs[key]);
          if (!logObj?.items?.[itemIndex] || logObj.items[itemIndex].type !== "Exercise") return;

          const removed = logObj.items.splice(itemIndex, 1)[0];
          workoutLogs[key] = logObj;

          requestSave();
          renderLogPanel();

          showUndoToast("Exercise removed.", () => {
            const curr = normalizeLog(workoutLogs[key]);
            if (!curr?.items) return;
            curr.items.splice(itemIndex, 0, removed);
            workoutLogs[key] = curr;

            requestSave();
            renderLogPanel();
          });
          break;
        }
      }
    };
  });
}
