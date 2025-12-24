// src/ui/rightPanel.js
import { constants } from "../state.js";
import { exerciseCategories } from "../data/exerciseCategories.js";
import { exerciseHistory, rememberExercise } from "../data/exerciseHistory.js";

/* -----------------------------
   Utilities and UID generation
   ----------------------------- */
function generateUID() {
  // simple unique id generator
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function ensureUID(item) {
  if (!item.__uid) item.__uid = generateUID();
}

/* ---------- Factories ---------- */

function createEmptyExerciseOrHeader(isExercise) {
  if (isExercise) {
    return {
      __uid: generateUID(),
      type: "Exercise",
      name: "New Exercise",
      setType: "straight",
      rest: 90,
      notes: "",
      sets: [{ weight: "", reps: 8, seconds: "", notes: "" }]
    };
  } else {
    return {
      __uid: generateUID(),
      type: "Header",
      name: "New Header",
      children: []
    };
  }
}

function createEmptySetForType(type) {
  if (type === "timed") {
    return { seconds: 60, reps: "", weight: "", notes: "" };
  }
  return { weight: "", reps: "", seconds: "", notes: "" };
}

/* ---------- DOM helper (keeps your existing helper) ---------- */
function makeEl(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.substr(2).toLowerCase(), v);
    else el.setAttribute(k, v);
  });
  children.forEach(c => el.appendChild(c));
  return el;
}

/* ---------- Render helpers (sets/cards) ---------- */

function renderSetRow(ex, set, setIndex, fileObj, parentHeader = null) {
  const row = makeEl("div", { class: "rp-set-row" });
  row.classList.add("rp-set-row");
  // Index
  row.appendChild(makeEl("div", { class: "rp-cell rp-cell-index", text: String(setIndex + 1) }));

  // Weight
  const w = makeEl("input", { class: "rp-input rp-weight", type: "text", value: set.weight ?? "" });
  w.addEventListener("input", () => set.weight = w.value);
  row.appendChild(makeEl("div", { class: "rp-cell" }, [w]));

  // %1RM
  const p = makeEl("input", { class: "rp-input rp-percent", type: "text", placeholder: "%1RM", value: set.percent1RM ?? "" });
  p.addEventListener("input", () => set.percent1RM = p.value);
  row.appendChild(makeEl("div", { class: "rp-cell" }, [p]));

  // Reps
  const reps = makeEl("input", { class: "rp-input rp-reps", type: "number", min: "0", value: set.reps ?? "" });
  reps.addEventListener("input", () => set.reps = reps.value === "" ? "" : Number(reps.value));
  row.appendChild(makeEl("div", { class: "rp-cell" }, [reps]));

  // Seconds
  const secs = makeEl("input", { class: "rp-input rp-seconds", type: "number", min: "0", value: set.seconds ?? "" });
  secs.addEventListener("input", () => set.seconds = secs.value === "" ? "" : Number(secs.value));
  row.appendChild(makeEl("div", { class: "rp-cell" }, [secs]));

  // Notes
  const note = makeEl("input", { class: "rp-input rp-notes", type: "text", value: set.notes ?? "" });
  note.addEventListener("input", () => set.notes = note.value);
  row.appendChild(makeEl("div", { class: "rp-cell rp-notes-cell" }, [note]));

  // Remove button
  const removeBtn = makeEl("button", { class: "rp-btn rp-btn-small rp-btn-danger", text: "×" });
  removeBtn.addEventListener("click", () => {
    ex.sets.splice(setIndex, 1);
    renderWorkoutEditor(fileObj);
  });
  row.appendChild(makeEl("div", { class: "rp-cell rp-cell-actions" }, [removeBtn]));

  return row;
}

function renderSetTable(ex, fileObj) {
  const wrapper = makeEl("div", { class: "rp-sets-wrapper" });
  const header = makeEl("div", { class: "rp-set-row rp-set-header" });

  ["#", "Weight", "%1RM", "Reps", "Seconds", "Notes", ""].forEach((title) => {
    header.appendChild(makeEl("div", { class: "rp-cell", text: title }));
  });
  wrapper.appendChild(header);

  (ex.sets || []).forEach((set, idx) => wrapper.appendChild(renderSetRow(ex, set, idx, fileObj)));

  const footer = makeEl("div", { class: "rp-sets-footer" });
  const addBtn = makeEl("button", { class: "rp-btn", text: "+ Add Set" });
  addBtn.addEventListener("click", () => {
    ex.sets = ex.sets || [];
    ex.sets.push(createEmptySetForType(ex.setType));
    renderWorkoutEditor(fileObj);
  });
  footer.appendChild(addBtn);

  const clearBtn = makeEl("button", { class: "rp-btn rp-btn-ghost", text: "Clear sets" });
  clearBtn.addEventListener("click", () => {
    if (!confirm("Clear all sets for this exercise?")) return;
    ex.sets = [];
    renderWorkoutEditor(fileObj);
  });
  footer.appendChild(clearBtn);

  wrapper.appendChild(footer);
  return wrapper;
}

/* ---------- Card Rendering: accepts parentHeader optional ---------- */

function renderCard(fileObj, ex, exIndex, parentHeader = null) {
  // ensure uid
  ensureUID(ex);

  if (ex.type === 'Exercise') {
    return renderExerciseCard(fileObj, ex, exIndex, parentHeader);
  } else {
    return renderHeaderCard(fileObj, ex, exIndex, parentHeader);
  }
}

function renderExerciseCard(fileObj, ex, exIndex, parentHeader = null) {
  const card = makeEl("div", { class: "exercise-card", draggable: "false" });
  card.classList.add("draggable-exercise");
  card.dataset.uid = ex.__uid;
  card.dataset.type = "Exercise";
  if (parentHeader) card.dataset.parentUid = parentHeader.__uid;

  // header (title + controls)
  const header = makeEl("div", { class: "exercise-card-header" });

  const titleWrap = makeEl("div", { class: "exercise-title-wrap" });

  // drag handle
  const dragHandle = makeEl("div", { class: "drag-handle", text: "⠿" });
  titleWrap.prepend(dragHandle);

  const toggle = makeEl("button", { class: "rp-btn rp-btn-toggle", text: "▾" });

  // name search & select
  const nameArea = makeEl("div", { class: "rp-exercise-name-area" });
  const searchInput = makeEl("input", {
    class: "rp-input rp-exercise-search",
    placeholder: "Search exercises...",
    value: ex.name || ""
  });

  const select = makeEl("select", { class: "rp-input rp-exercise-select" });
  select.appendChild(new Option("-- Choose Exercise --", ""));

  const addGroup = (label, arr) => {
    const group = makeEl("optgroup", { label });
    arr.forEach(exName => {
      const opt = new Option(exName, exName);
      group.appendChild(opt);
    });
    select.appendChild(group);
  };

  if (exerciseHistory.size > 0) addGroup("Recently Used", [...exerciseHistory]);
  Object.entries(exerciseCategories).forEach(([category, items]) => addGroup(category, items));

  select.addEventListener("change", () => {
    const val = select.value;
    if (val) {
      ex.name = val;
      searchInput.value = val;
      rememberExercise(val);
    }
  });

  searchInput.addEventListener("input", () => {
    const query = searchInput.value.toLowerCase();
    ex.name = searchInput.value;
    for (let i = 0; i < select.options.length; i++) {
      const opt = select.options[i];
      if (!opt.value) continue;
      opt.hidden = !opt.text.toLowerCase().includes(query);
    }
  });

  nameArea.appendChild(toggle);
  nameArea.appendChild(searchInput);
  nameArea.appendChild(select);

  titleWrap.appendChild(nameArea);
  header.appendChild(titleWrap);

  // header controls (duplicate / remove)
  const headerControls = makeEl("div", { class: "exercise-card-controls" });
  const dupBtn = makeEl("button", { class: "rp-btn rp-btn-duplicate", text: "Duplicate" });
  dupBtn.addEventListener("click", () => {
    const clone = JSON.parse(JSON.stringify(ex));
    clone.__uid = generateUID();
    clone.name = clone.name + " (copy)";
    // insert after current location: if in header push into header.children, else root
    if (parentHeader) {
      parentHeader.children.splice(exIndex + 1, 0, clone);
    } else {
      fileObj.exercises.splice(exIndex + 1, 0, clone);
    }
    renderWorkoutEditor(fileObj);
  });
  headerControls.appendChild(dupBtn);

  const removeBtn = makeEl("button", { class: "rp-btn rp-btn-danger", text: "Remove" });
  removeBtn.addEventListener("click", () => {
    if (!confirm(`Remove exercise "${ex.name}"?`)) return;
    if (parentHeader) {
      parentHeader.children.splice(exIndex, 1);
    } else {
      fileObj.exercises.splice(exIndex, 1);
    }
    renderWorkoutEditor(fileObj);
  });
  headerControls.appendChild(removeBtn);

  header.appendChild(headerControls);
  card.appendChild(header);

  // content (sets)
  const content = makeEl("div", { class: "exercise-card-content" });
  content.appendChild(renderSetTable(ex, fileObj));
  let collapsed = false;
  toggle.addEventListener("click", () => {
    collapsed = !collapsed;
    content.style.display = collapsed ? "none" : "block";
    toggle.textContent = collapsed ? "▸" : "▾";
  });

  card.appendChild(content);

  return card;
}

function renderHeaderCard(fileObj, ex, exIndex, parentHeader = null) {
  // header cannot be nested in this implementation (but could be extended)
  const card = makeEl("div", { class: "header-card", draggable: "false" });
  card.classList.add("draggable-header");
  card.dataset.uid = ex.__uid;
  card.dataset.type = "Header";

  const header = makeEl("div", { class: "header-card-header" });

  const titleWrap = makeEl("div", { class: "exercise-title-wrap" });

  // drag handle for header (moves header + children)
  const dragHandle = makeEl("div", { class: "drag-handle", text: "⠿" });
  titleWrap.prepend(dragHandle);

  const nameInput = makeEl("input", { class: "rp-input rp-exercise-name", value: ex.name || "", placeholder: "Header name" });
  nameInput.addEventListener("input", () => ex.name = nameInput.value);
  titleWrap.appendChild(nameInput);

  header.appendChild(titleWrap);

  // header-level controls (duplicate, add-child, remove)
  const headerControls = makeEl("div", { class: "exercise-card-controls" });

  const addChildBtn = makeEl("button", { class: "rp-btn rp-btn-header-add", text: "+ Add Exercise" });

  addChildBtn.addEventListener("click", () => {
    const newEx = createEmptyExerciseOrHeader(true);
    ex.children = ex.children || [];
    ex.children.push(newEx);
    renderWorkoutEditor(fileObj);
  });
  headerControls.appendChild(addChildBtn);

  const dupBtn = makeEl("button", { class: "rp-btn rp-btn-duplicate", text: "Duplicate" });
  dupBtn.addEventListener("click", () => {
    const clone = JSON.parse(JSON.stringify(ex));
    clone.__uid = generateUID();
    // regenerate UIDs for children
    clone.children = (clone.children || []).map(c => { c.__uid = generateUID(); return c; });
    fileObj.exercises.splice(exIndex + 1, 0, clone);
    renderWorkoutEditor(fileObj);
  });
  headerControls.appendChild(dupBtn);

  const removeBtn = makeEl("button", { class: "rp-btn rp-btn-danger", text: "Remove" });
  removeBtn.addEventListener("click", () => {
    if (!confirm(`Remove header "${ex.name}" and its children?`)) return;
    fileObj.exercises.splice(exIndex, 1);
    renderWorkoutEditor(fileObj);
  });
  headerControls.appendChild(removeBtn);

  header.appendChild(headerControls);
  card.appendChild(header);

  // children wrapper (collapsible)
  const childWrapper = makeEl("div", { class: "header-children" });
  childWrapper.dataset.containerFor = ex.__uid;
  // for collapse animation we put CSS to transition max-height
  const collapseToggle = makeEl("button", { class: "rp-btn rp-btn-toggle", text: "▾" });
  let collapsed = false;
  collapseToggle.addEventListener("click", () => {
    collapsed = !collapsed;
    childWrapper.style.maxHeight = collapsed ? "0px" : `${childWrapper.scrollHeight}px`;
    collapseToggle.textContent = collapsed ? "▸" : "▾";
  });

  titleWrap.appendChild(dragHandle);
  titleWrap.appendChild(collapseToggle);
  titleWrap.appendChild(nameInput);


  // render children inside wrapper (done by caller)
  card.appendChild(childWrapper);

  return card;
}

/* ---------- TOP-LEVEL RENDER ---------- */

export function renderWorkoutEditor(fileObj) {
  console.log("assasasa");
  // ensure exercises array exists
  if (!fileObj.exercises) fileObj.exercises = [];

  // ensure each item has uid & each header's children have uid
  fileObj.exercises.forEach(item => {
    ensureUID(item);
    if (item.type === "Header" && Array.isArray(item.children)) {
      item.children.forEach(child => ensureUID(child));
    } else if (item.type === "Header" && !Array.isArray(item.children)) {
      item.children = [];
    }
  });

  const container = constants.rightBox;
  container.innerHTML = "";

  // header area (title, save/export/rename)
  const header = makeEl("div", { class: "rp-header" });
  header.classList.add("rp-header");
  header.appendChild(makeEl("h2", { text: fileObj.name || "Workout" }));

  const headerControls = makeEl("div", { class: "rp-header-controls" });

  const renameBtn = makeEl("button", { class: "rp-btn rp-btn-ghost", text: "Rename Workout" });
  renameBtn.addEventListener("click", () => {
    const newName = prompt("New workout name:", fileObj.name || "");
    if (newName) {
      fileObj.name = newName;
      header.querySelector("h2").textContent = newName;
      const evt = new CustomEvent("workout-renamed", { detail: { name: newName } });
      document.dispatchEvent(evt);
    }
  });
  headerControls.appendChild(renameBtn);

  const exportBtn = makeEl("button", { class: "rp-btn", text: "Export JSON" });
  exportBtn.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(fileObj, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = (fileObj.name || "workout") + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });
  headerControls.appendChild(exportBtn);

  header.appendChild(headerControls);
  container.appendChild(header);

  // Add Exercise / Header buttons (root-level)
  const addExerciseRow = makeEl("div", { class: "rp-add-exercise-row" });
  const addExerciseBtn = makeEl("button", { class: "rp-btn rp-btn-primary", text: "+ Add Exercise" });
  addExerciseBtn.addEventListener("click", () => {
    fileObj.exercises.push(createEmptyExerciseOrHeader(true));
    renderWorkoutEditor(fileObj);
  });
  addExerciseRow.appendChild(addExerciseBtn);

  const addHeaderBtn = makeEl("button", { class: "rp-btn rp-btn-primary", text: "+ Add Header" });
  addHeaderBtn.addEventListener("click", () => {
    fileObj.exercises.push(createEmptyExerciseOrHeader(false));
    renderWorkoutEditor(fileObj);
  });
  addExerciseRow.appendChild(addHeaderBtn);

  const pasteBtn = makeEl("button", { class: "rp-btn rp-btn-ghost", text: "Paste/Import JSON" });
  pasteBtn.addEventListener("click", async () => {
    const raw = prompt("Paste a workout JSON object here:");
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed.name || !Array.isArray(parsed.exercises)) {
        alert("Invalid workout JSON (needs name and exercises array).");
        return;
      }
      fileObj.name = parsed.name;
      // ensure uids for imported items
      parsed.exercises.forEach(it => {
        if (!it.__uid) it.__uid = generateUID();
        if (it.type === "Header" && Array.isArray(it.children)) {
          it.children.forEach(c => { if (!c.__uid) c.__uid = generateUID(); });
        }
      });
      fileObj.exercises = parsed.exercises;
      renderWorkoutEditor(fileObj);
      document.dispatchEvent(new CustomEvent("workout-renamed", { detail: { name: parsed.name } }));
    } catch (err) {
      alert("JSON parse error: " + err.message);
    }
  });
  addExerciseRow.appendChild(pasteBtn);

  container.appendChild(addExerciseRow);

  // exercises list container
  const list = makeEl("div", { class: "rp-exercises-list" });

  // map to help render child indices
  fileObj.exercises.forEach((item, idx) => {
    // render header or exercise
    if (item.type === "Header") {
      const headerCard = renderCard(fileObj, item, idx, null);
      // the header's child container must be populated with rendered children
      const childWrapper = headerCard.querySelector(".header-children");
      // fill children
      (item.children || []).forEach((child, ci) => {
        const childCard = renderCard(fileObj, child, ci, item);
        childWrapper.appendChild(childCard);
      });
      list.appendChild(headerCard);
    } else {
      const exCard = renderCard(fileObj, item, idx, null);
      list.appendChild(exCard);
    }
  });

  container.appendChild(list);

  // enable drag system after the DOM exists
  import("./dragExercises.js").then(m => {
    m.enableExerciseDrag(list, fileObj);
  });
}
