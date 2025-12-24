const version = '1.0';

export const constants = {
    currentDirectory: "\\", 
    directoryPath: [], 
    openedFile: null, 
    currentPath: document.getElementById('currentPath'), 
    workoutList: document.getElementById('workoutList'), 
    rightBox: document.getElementById('rightBox'), 
    table: document.getElementById('workoutTableBody'), 
    name: document.getElementById('name'),
}

export const files = {
  name: '/',
  type: 'folder',
  children: [
    {
      name: 'Chest',
      type: 'folder',
      children: []
    },
    {
      name: 'Back',
      type: 'folder',
      children: [
        { name: 'Pull Day', type: 'file', data: [] },
        { name: 'Lat Focus', type: 'file', data: [] },
      ]
    },
    { name: 'Cardio', type: 'file', data: [] }
  ]
};

/* ===============================
   Workout Logs (Persistent)
   =============================== */

const LOGS_KEY = "rp_workout_logs_v1";
const DATE_KEY = "rp_current_log_date_v1";

export const workoutLogs = JSON.parse(
  localStorage.getItem(LOGS_KEY) || "{}"
);

export const logState = {
  currentDate: new Date(
    localStorage.getItem(DATE_KEY) || Date.now()
  )
};

export function saveLogs() {
  saveAll();
}

// state.js (add/adjust these)
const STORAGE_KEY = "fitnessTracker.appData";
const SCHEMA_VERSION = 1;

// Example: ensure these are exported from state.js already
// export let files = ...
// export let workoutLogs = ...
// export let logState = ...

export function getAppData() {
  return {
    files,
    workoutLogs,
    logState: {
      ...logState,
      currentDate: logState.currentDate instanceof Date
        ? logState.currentDate.toISOString()
        : logState.currentDate,
    },
  };
}

export function setAppData(data) {
  // minimal validation + fallbacks
  if (data?.files) {
    // replace in-place if your app expects same object reference,
    // otherwise assign if your app architecture supports it.
    // simplest: overwrite exported bindings if they are `let`.
    // If your files/workoutLogs are const objects, mutate instead.
  }

  // Safer approach: mutate objects to keep references stable
  if (data?.files) {
    Object.keys(files).forEach(k => delete files[k]);
    Object.assign(files, data.files);
  }
  if (data?.workoutLogs) {
    Object.keys(workoutLogs).forEach(k => delete workoutLogs[k]);
    Object.assign(workoutLogs, data.workoutLogs);
  }
  if (data?.logState) {
    Object.assign(logState, data.logState);
    if (typeof logState.currentDate === "string") {
      logState.currentDate = new Date(logState.currentDate);
    }
  }
}

export function saveAll() {
  const payload = {
    app: "FitnessTracker",
    schemaVersion: SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    data: getAppData(),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

export function loadAll() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return false;

  try {
    const payload = JSON.parse(raw);

    // Basic validation
    if (payload?.app !== "FitnessTracker" || !payload?.data) return false;

    // Future migrations:
    // if (payload.schemaVersion === 0) payload = migrate0to1(payload);

    setAppData(payload.data);
    return true;
  } catch (e) {
    console.warn("Failed to load saved data:", e);
    return false;
  }
}
