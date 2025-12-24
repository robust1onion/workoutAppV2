import { renderExplorer } from "./render.js";
import { files, constants, saveAll } from "../state.js";

export function getCurrentFolder() {
    let temp = files;

    for (let i = 0; i < constants.directoryPath.length; i++) {
        const next = temp.children.find(
            (child) => child.name === constants.directoryPath[i] && child.type === 'folder'
        );
        if (next) {
            temp = next;
        } else {
            console.warn("Folder not found:", constants.directoryPath[i]);
            break;
        }
    }

    return temp;
}

export function getChildFiles() {
    let temp = getCurrentFolder();

    return temp.children.map(child => ({
        name: child.name,
        type: child.type,
        emoji: child.type === 'folder' ? '📁 ' : '📄 '
    }));
}

export function addFolder(name) {
    const currentFolder = getCurrentFolder();

    // prevent duplicates
    if (currentFolder.children.some(child => child.name === name)) {
        alert("A folder or workout with that name already exists!");
        return;
    }

    currentFolder.children.push({
        name,
        type: "folder",
        children: []
    });

    saveAll();
    renderExplorer();
}

export function addWorkout(name) {
    const currentFolder = getCurrentFolder();

    if (currentFolder.children.some(child => child.name === name)) {
        alert("A folder or workout with that name already exists!");
        return;
    }

    currentFolder.children.push({
        name,
        type: "file",
        data: [] // for your workout entries later
    });

    saveAll();
    renderExplorer();
}

export function downloadItem(item) {
    const blob = new Blob([JSON.stringify(item, null, 2)], {
        type: "application/json",
    });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = item.name + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

export function importFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const obj = JSON.parse(e.target.result);
            const current = getCurrentFolder();

            if (current.children.some((c) => c.name === obj.name)) {
                alert("Item with that name already exists!");
                return;
            }

            current.children.push(obj);
            renderExplorer();
        } catch (err) {
            alert("Invalid JSON file!");
        }
    };
    reader.readAsText(file);

    saveAll();
}

export function deleteItem(item) {
  const parentFolder = getCurrentFolder();

  // Remove the item from the parent's children array
  const index = parentFolder.children.findIndex(child => child === item);
  if (index !== -1) {
    parentFolder.children.splice(index, 1);
  }

  saveAll();
}

export function renameFolderOrFile(oldName, newName) {
  const parentFolder = getCurrentFolder();

  // Find the item by name and update its name
  const item = parentFolder.children.find(child => child.name === oldName);
  if (item) {
    item.name = newName;
    renderExplorer();  // Re-render after renaming
  } else {
    alert('Item not found!');
  }

  saveAll();
}

export function getItemByName(name) {
    const parentFolder = getCurrentFolder();
    return parentFolder.children.find(item => item.name === name);
}

export function moveItem(draggedItem, targetItem) {
    const parentFolder = getCurrentFolder();

    if (draggedItem === targetItem) return; // Can't drop onto itself
    if (targetItem.children && targetItem.children.includes(draggedItem)) return; // Already inside


    // Remove the dragged item from its original position
    const index = parentFolder.children.indexOf(draggedItem);
    if (index !== -1) {
        parentFolder.children.splice(index, 1);
    }

    // Add the dragged item to the target location (folder)
    if (targetItem.type === 'folder') {
        targetItem.children.push(draggedItem); // If the target is a folder, move item into it
    } else {
        parentFolder.children.push(draggedItem); // If target is a file, move it at the same level
    }

    saveAll();
}

export function sortCurrentFolder() {
    const folder = getCurrentFolder();

    folder.children.sort((a, b) => {
        // First: folders before files
        if (a.type === "folder" && b.type === "file") return -1;
        if (a.type === "file" && b.type === "folder") return 1;

        // Second: alphabetical inside each group
        return a.name.localeCompare(b.name);
    });

    saveAll();
}