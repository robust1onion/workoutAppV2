import { constants } from "./state.js";
import { renderAll, renderExplorer, openFile } from "./ui/render.js";
import { addFolder, addWorkout, importFile, sortCurrentFolder } from "./ui/explorer.js";
import { renderLogPanel } from "./ui/logPanel.js";

renderAll();

// Go up directory
document.getElementById('upDirBtn').addEventListener('click', () => {
    if (constants.directoryPath.length > 0) {
        constants.directoryPath.pop();

        if (constants.directoryPath.length === 0) {
            constants.currentDirectory = "C:\\";
        } else {
            constants.currentDirectory = "C:\\" + constants.directoryPath.join('\\');
        }
        renderExplorer();
    }
});

// New folder
document.getElementById("newFolderBtn").addEventListener("click", () => {
    const name = prompt("Enter folder name:");
    if (name) addFolder(name);
});

// New file
document.getElementById("newWorkoutBtn").addEventListener("click", () => {
    const name = prompt("Enter workout name:");
    if (name) addWorkout(name);
});

// Sorting
document.getElementById("sortBtn").addEventListener("click", () => {
    sortCurrentFolder();
    renderExplorer();
});

// Global JSON import drag area
const dropZone = document.body;

dropZone.addEventListener("dragover", (e) => {
    // Only highlight if real files are being dragged in from outside
    if (!e.dataTransfer.types.includes("Files")) {
        e.preventDefault();
        return;
    }

    e.preventDefault();
    dropZone.style.background = "#e8f3ff";
});

dropZone.addEventListener("dragleave", () => {
    dropZone.style.background = "";
});

dropZone.addEventListener("drop", (e) => {
    dropZone.style.background = "";
    e.preventDefault();

    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith(".json")) {
        importFile(file);
    }
});

renderLogPanel();

import { exportAllData, promptImportAll, resetAllData } from "./ui/backup.js";
import { loadAll, saveAll } from "./state.js";

// Load local save (if any) BEFORE rendering
loadAll();

// Render after load
renderAll();
renderLogPanel();

// Buttons
document.getElementById("btnExportAll").addEventListener("click", exportAllData);
document.getElementById("btnImportAll").addEventListener("click", promptImportAll);
document.getElementById("btnResetAll").addEventListener("click", resetAllData);

// Optional safety save on close
window.addEventListener("beforeunload", () => saveAll());
