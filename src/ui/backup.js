// src/ui/backup.js
import { getAppData, setAppData, saveAll, loadAll } from "../state.js";
import { renderExplorer } from "./render.js";
import { renderLogPanel } from "./logPanel.js";

const BACKUP_APP = "FitnessTracker";
const BACKUP_SCHEMA = 1;

export function exportAllData() {
  const payload = {
    app: BACKUP_APP,
    schemaVersion: BACKUP_SCHEMA,
    exportedAt: new Date().toISOString(),
    data: getAppData(),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = `fitness-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function promptImportAll() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "application/json";
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;

    try {
      await importAllDataFromFile(file);
      alert("Import complete!");
    } catch (e) {
      alert(`Import failed: ${e?.message || e}`);
    }
  };
  input.click();
}

export function importAllDataFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.onload = () => {
      try {
        const payload = JSON.parse(String(reader.result));

        if (payload?.app !== BACKUP_APP || !payload?.data) {
          throw new Error("Not a valid FitnessTracker backup file.");
        }

        // (optional) future: schema migration logic here
        setAppData(payload.data);
        saveAll();

        // refresh UI
        renderExplorer();
        renderLogPanel();

        resolve(true);
      } catch (err) {
        reject(err);
      }
    };
    reader.readAsText(file);
  });
}

export function resetAllData() {
  const ok = confirm("Reset ALL data (templates + logs)? You can’t undo this. Export first!");
  if (!ok) return;

  localStorage.clear();  // simplest + reliable
  // If you prefer only your key: localStorage.removeItem("fitnessTracker.appData");

  // reload fresh defaults from code
  loadAll(); // will do nothing if no save exists, but keeps flow consistent

  // refresh UI
  renderExplorer();
  renderLogPanel();
}
