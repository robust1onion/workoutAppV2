// src/ui/dragExercises.js
// Full rewrite: ghost-clone dragging, placeholder insertion, scroll-safe movement, and auto-scroll.

let state = {
  draggingEl: null,        // original card element being dragged
  ghost: null,             // floating clone that follows pointer
  placeholder: null,       // placeholder element in DOM
  startPointerOffsetY: 0,  // pointer offset inside the card
  rootList: null,          // top-level container passed to enableExerciseDrag
  fileObj: null,           // file object containing exercises (passed in)
  uidLookup: new Map(),    // uid -> original data object lookup
  autoScrollRaf: null,     // requestAnimationFrame id for auto-scroll loop
  lastPointerEvent: null,  // last pointer event (for auto-scroll)
  autoScrollActive: false, // whether auto-scroll is running
};

const AUTO_SCROLL_MARGIN = 80;   // px from viewport edge to trigger auto-scroll
const AUTO_SCROLL_SPEED = 12;    // px per frame max

export function enableExerciseDrag(rootList, fileObj) {
  // store references
  state.rootList = rootList;
  state.fileObj = fileObj;

  // rebuild uid lookup (map uid -> object reference)
  state.uidLookup.clear();
  (fileObj.exercises || []).forEach(item => {
    if (item.__uid) state.uidLookup.set(item.__uid, item);
    if (item.type === "Header" && Array.isArray(item.children)) {
      item.children.forEach(ch => { if (ch.__uid) state.uidLookup.set(ch.__uid, ch); });
    }
  });

  // use event delegation to catch pointerdown on any .drag-handle inside the list
  rootList.addEventListener("pointerdown", function delegatedPointerDown(e) {
    const handle = e.target.closest(".drag-handle");
    if (!handle) return;
    const card = handle.closest(".exercise-card, .header-card");
    if (!card) return;

    // Only left button / primary pointer
    if (e.button !== 0) return;

    startDrag(e, card);
  });
}

// ----- Drag lifecycle -----

function startDrag(e, card) {
  e.preventDefault();

  state.draggingEl = card;
  state.lastPointerEvent = e;

  // capture pointer so we get pointerup even if the pointer leaves the element
  try { card.setPointerCapture?.(e.pointerId); } catch (err) {}

  // compute pointer offset inside card so the ghost stays "grabbed" at the same point
  const rect = card.getBoundingClientRect();
  state.startPointerOffsetY = e.clientY - rect.top;

  // create placeholder with same height & classes for styling
  state.placeholder = document.createElement("div");
  state.placeholder.className = "drag-placeholder";
  state.placeholder.style.height = rect.height + "px";
  state.placeholder.style.width = rect.width + "px";
  state.placeholder.style.boxSizing = "border-box";

  // insert placeholder in DOM where the card currently is
  card.after(state.placeholder);

  // create ghost (clone) that follows the pointer
  state.ghost = card.cloneNode(true);
  state.ghost.classList.add("drag-ghost");
  // style the ghost for fixed positioning above layout
  Object.assign(state.ghost.style, {
    position: "fixed",
    left: rect.left + "px",
    top: rect.top + "px",
    width: rect.width + "px",
    zIndex: 9999,
    pointerEvents: "none",
    opacity: 0.92,
    transform: "translateZ(0)",
    boxShadow: "0 8px 24px rgba(0,0,0,0.12)"
  });

  // hide original visually (but keep in DOM for reference)
  state.draggingEl.style.visibility = "hidden";

  document.body.appendChild(state.ghost);

  // listen for pointer move / up on document
  document.addEventListener("pointermove", onMove, { passive: false });
  document.addEventListener("pointerup", onEnd, { passive: true });

  // start auto-scroll loop
  state.autoScrollActive = true;
  startAutoScrollLoop();
}

function onMove(e) {
  if (!state.draggingEl) return;
  e.preventDefault(); // stop text selection etc.
  state.lastPointerEvent = e;

  // update ghost position to follow pointer, using the stored pointer offset
  const x = e.clientX;
  const y = e.clientY - state.startPointerOffsetY;
  state.ghost.style.left = (x - 8) + "px"; // slight x-offset so pointer isn't occluded
  state.ghost.style.top = y + "px";

  // determine drop container (header's .header-children or root list)
  const { container, index } = findDropContainerAndIndex(e);

  if (!container) return;

  // insert placeholder at computed index
  const children = Array.from(container.children).filter(n => n !== state.ghost && n !== state.placeholder && n !== state.draggingEl);
  if (index >= children.length) {
    // append
    if (container !== state.placeholder.parentElement) container.appendChild(state.placeholder);
    else if (state.placeholder.nextSibling) container.appendChild(state.placeholder); // move placeholder to end
  } else {
    // insert before children[index]
    const ref = children[index];
    if (ref && ref !== state.placeholder) container.insertBefore(state.placeholder, ref);
  }
}

function onEnd(e) {
  if (!state.draggingEl) return;

  // remove ghost and reveal original
  state.ghost?.remove();
  state.ghost = null;

  state.draggingEl.style.visibility = ""; // restore

  // replace placeholder with the original card
  if (state.placeholder && state.placeholder.parentElement) {
    state.placeholder.replaceWith(state.draggingEl);
  }

  // stop auto-scroll loop
  state.autoScrollActive = false;

  // cleanup listeners
  document.removeEventListener("pointermove", onMove);
  document.removeEventListener("pointerup", onEnd);

  // reconstruct fileObj.exercises from DOM order
  applyNewOrderFromDOM();

  // small timeout to allow UI to settle before re-enabling drag logic
  setTimeout(() => {
    // re-run uidLookup update to ensure references are correct for next drag
    state.uidLookup.clear();
    (state.fileObj.exercises || []).forEach(item => {
      if (item.__uid) state.uidLookup.set(item.__uid, item);
      if (item.type === "Header" && Array.isArray(item.children)) {
        item.children.forEach(ch => { if (ch.__uid) state.uidLookup.set(ch.__uid, ch); });
      }
    });
  }, 30);

  // final cleanup
  state.draggingEl = null;
  state.placeholder = null;
  state.lastPointerEvent = null;
}

// ----- Helper: find drop container and index inside that container -----
// Returns a container element and an index (0..n) where the placeholder should be inserted.
function findDropContainerAndIndex(e) {
  // pick the element directly under the pointer (ignore the ghost by temporarily hiding it if necessary)
  let el = document.elementFromPoint(e.clientX, e.clientY);
  if (!el) {
    // fallback to root list
    return { container: state.rootList, index: state.rootList.children.length };
  }

  // If element is the ghost clone (it could be under pointer because pointer overlaps ghost),
  // try offsetting the point slightly vertically to get the underlying element
  if (el.closest && el.closest(".drag-ghost")) {
    el = document.elementFromPoint(e.clientX, e.clientY - state.startPointerOffsetY) || el;
  }

  const headerCard = el.closest(".header-card");
  const headerChildren =
    headerCard?.querySelector(".header-children") || null;

  const root = el.closest(".rp-exercises-list");

  const container = headerChildren || root || state.rootList;


  // compute index by walking the container's children
  const children = Array.from(container.children).filter(n => n !== state.placeholder && n !== state.draggingEl && !n.classList.contains("drag-ghost"));

  // pointer Y relative to container top
  const containerRect = container.getBoundingClientRect();
  const pointerY = e.clientY;

  // default append
  let insertIndex = children.length;

  for (let i = 0; i < children.length; i++) {
    const c = children[i];
    const r = c.getBoundingClientRect();
    const mid = r.top + r.height / 2;
    if (pointerY < mid) {
      insertIndex = i;
      break;
    }
  }

  return { container, index: insertIndex };
}

// ----- Rebuild fileObj.exercises based on DOM structure -----
function applyNewOrderFromDOM() {
  if (!state.rootList || !state.fileObj) return;

  const newRoot = [];
  const children = Array.from(state.rootList.children);

  for (let node of children) {
    if (node.classList.contains("header-card")) {
      const headerUid = node.dataset.uid;
      const headerObj = state.uidLookup.get(headerUid);

      // If we can't find the original object, skip
      if (!headerObj) continue;

      // clone the header object (shallow) to avoid aliasing UI nodes; then rebuild children array in correct order
      const clone = structuredClone(headerObj);
      clone.children = [];

      const wrapper = node.querySelector(".header-children");
      if (wrapper) {
        const childCards = Array.from(wrapper.querySelectorAll(".exercise-card"));
        for (let c of childCards) {
          const cu = c.dataset.uid;
          const childObj = state.uidLookup.get(cu);
          if (childObj) clone.children.push(childObj);
        }
      }

      newRoot.push(clone);
    } else if (node.classList.contains("exercise-card")) {
      const uid = node.dataset.uid;
      const obj = state.uidLookup.get(uid);
      if (obj) newRoot.push(obj);
    }
  }

  // replace fileObj.exercises with the new order
  state.fileObj.exercises = newRoot;
}

// ----- Auto-scroll while dragging (near viewport edges) -----
function startAutoScrollLoop() {
  if (state.autoScrollRaf) cancelAnimationFrame(state.autoScrollRaf);

  function step() {
    if (!state.autoScrollActive) {
      state.autoScrollRaf = null;
      return;
    }
    const evt = state.lastPointerEvent;
    if (evt) {
      const y = evt.clientY;
      const vh = window.innerHeight;

      let scrollBy = 0;
      if (y < AUTO_SCROLL_MARGIN) {
        // near top
        const pct = (AUTO_SCROLL_MARGIN - y) / AUTO_SCROLL_MARGIN;
        scrollBy = -Math.min(AUTO_SCROLL_SPEED * pct, AUTO_SCROLL_SPEED);
      } else if (y > vh - AUTO_SCROLL_MARGIN) {
        const pct = (y - (vh - AUTO_SCROLL_MARGIN)) / AUTO_SCROLL_MARGIN;
        scrollBy = Math.min(AUTO_SCROLL_SPEED * pct, AUTO_SCROLL_SPEED);
      }

      if (scrollBy !== 0) {
        window.scrollBy({ top: scrollBy, behavior: "auto" });
      }
    }

    state.autoScrollRaf = requestAnimationFrame(step);
  }

  state.autoScrollRaf = requestAnimationFrame(step);
}

export default {
  enableExerciseDrag
};
