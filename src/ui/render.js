// src/ui/render.js
import { files, constants } from "../state.js";
import {
    getChildFiles,
    getCurrentFolder,
    downloadItem,
    deleteItem,
    renameFolderOrFile,
    getItemByName,
    moveItem
} from "./explorer.js";

import { renderWorkoutEditor } from "./rightPanel.js";

export function renderExplorer() {
    const folder = getCurrentFolder();
    constants.currentPath.textContent = constants.directoryPath.join("/") || "/";

    // Reset list
    constants.workoutList.innerHTML = "";

    // Neutral drag zone to prevent red 🚫 flicker
    constants.workoutList.addEventListener("dragenter", e => e.preventDefault());
    constants.workoutList.addEventListener("dragover", e => e.preventDefault());
    constants.workoutList.addEventListener("drop", e => e.preventDefault());

    if (!folder.children.length) {
        const msg = document.createElement("div");
        msg.textContent = "(empty folder)";
        msg.style.color = "#777";
        msg.style.fontStyle = "italic";
        constants.workoutList.appendChild(msg);
        return;
    }

    const workoutList = constants.workoutList;

    const upDropZone = document.createElement('div');
    upDropZone.textContent = "📤 Move up a folder";
    upDropZone.style.padding = "6px";
    upDropZone.style.textAlign = "center";
    upDropZone.style.color = "#555";
    upDropZone.style.fontStyle = "italic";
    upDropZone.style.borderBottom = "1px solid #ddd";
    upDropZone.style.cursor = "pointer";
    workoutList.prepend(upDropZone);

    upDropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        upDropZone.style.background = "#e8f3ff";
    });

    upDropZone.addEventListener("dragleave", () => {
        upDropZone.style.background = "";
    });

    upDropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        upDropZone.style.background = "";

        const path = JSON.parse(e.dataTransfer.getData("text/plain"));
        if (!path) return;

        let draggedItemParent = files;
        for (let i = 0; i < path.length - 1; i++) {
            draggedItemParent = draggedItemParent.children.find(
                c => c.name === path[i] && c.type === "folder"
            );
        }

        const draggedItem = draggedItemParent.children.find(
            c => c.name === path[path.length - 1]
        );

        if (!draggedItem) return;

        // Remove from current folder
        const index = draggedItemParent.children.indexOf(draggedItem);
        if (index !== -1) draggedItemParent.children.splice(index, 1);

        // Add to parent folder (or root)
        if (constants.directoryPath.length > 0) {
            let folder = files;
            for (let i = 0; i < constants.directoryPath.length - 1; i++) {
                folder = folder.children.find(c => c.name === constants.directoryPath[i] && c.type === "folder");
            }
            folder.children.push(draggedItem);
        } else {
            files.children.push(draggedItem);
        }

        renderExplorer();
    });


    folder.children.forEach((child) => {
        const row = document.createElement("div");
        row.classList.add("file-item-row");

        const nameBtn = document.createElement("button");
        nameBtn.classList.add("file-item");
        nameBtn.textContent =
            (child.type === "folder" ? "📁 " : "📄 ") + child.name;

        // Make draggable
        nameBtn.setAttribute("draggable", "true");

        nameBtn.addEventListener("dragstart", (e) => {
            const path = [...constants.directoryPath, child.name];
            e.dataTransfer.setData("text/plain", JSON.stringify(path));
        });

        // Block flicker over file/folder items
        nameBtn.addEventListener("dragenter", e => e.preventDefault());
        nameBtn.addEventListener("dragover", e => e.preventDefault());
        nameBtn.addEventListener("drop", e => e.preventDefault());
        
        // If this is a folder, allow dropping INTO it
        if (child.type === "folder") {

            nameBtn.addEventListener("dragover", (e) => {
                e.preventDefault();
                nameBtn.style.background = "rgba(0, 255, 100, 0.18)";
            });

            nameBtn.addEventListener("dragleave", () => {
                nameBtn.style.background = "";
            });

            nameBtn.addEventListener("drop", (e) => {
                e.preventDefault();
                nameBtn.style.background = "";

                const path = JSON.parse(e.dataTransfer.getData("text/plain"));
                if (!path) return;

                // Get dragged item from path
                let draggedItemParent = files;
                for (let i = 0; i < path.length - 1; i++) {
                    draggedItemParent = draggedItemParent.children.find(
                        c => c.name === path[i] && c.type === "folder"
                    );
                }

                const draggedItem = draggedItemParent.children.find(
                    c => c.name === path[path.length - 1]
                );

                if (!draggedItem) return;

                moveItem(draggedItem, child);
                renderExplorer();
            });
        }

        // Right click context menu
        nameBtn.addEventListener("contextmenu", (e) => {
            e.preventDefault();
            showContextMenu(e, child);
        });

        // Double click: enter folder or open file
        nameBtn.addEventListener("dblclick", () => {
            if (child.type === "folder") {
                constants.directoryPath.push(child.name);
                renderExplorer();
            } else {
                openFile(child);
            }
        });

        row.appendChild(nameBtn);
        constants.workoutList.appendChild(row);
    });
}

export function renderAll() {
    renderExplorer();
}

// keep the rest of showContextMenu and helpers as before
function showContextMenu(e, file) {
    const currentFolder = getCurrentFolder();
    const contextMenu = document.getElementById('contextMenu');
    contextMenu.style.top = `${e.pageY}px`;
    contextMenu.style.left = `${e.pageX}px`;
    contextMenu.style.display = 'block';

    const renameButton = document.getElementById('renameFile');
    const downloadButton = document.getElementById('downloadFile');
    const deleteButton = document.getElementById('deleteFile');

    renameButton.onclick = () => {
        const newName = prompt("Enter new name:", file.name);
        if (newName && newName !== file.name) {
            renameFolderOrFile(file.name, newName);
        }
        contextMenu.style.display = 'none';
    };

    downloadButton.onclick = () => {
        downloadItem(file);
        contextMenu.style.display = 'none';
    };

    deleteButton.onclick = () => {
        const confirmation = confirm("Are you sure you want to delete this item?");
        if (confirmation) {
            deleteItem(file);
            renderExplorer();
        }
        contextMenu.style.display = 'none';
    };
}

document.addEventListener('click', () => {
    const cm = document.getElementById('contextMenu');
    if (cm) cm.style.display = 'none';
});

export function openFile(fileObj) {
    // upgrade older format
    if (!fileObj.exercises) {
        fileObj.exercises = fileObj.data || [];
        delete fileObj.data;
    }

    constants.openedFile = fileObj;
    renderWorkoutEditor(fileObj);
}


// When a workout is renamed via the rightPanel, re-render explorer to update names
document.addEventListener("workout-renamed", () => {
    renderExplorer();
});