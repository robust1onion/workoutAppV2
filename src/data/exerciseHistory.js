export const exerciseHistory = new Set();

// Add to history
export function rememberExercise(name) {
  if (name && name.trim() !== "") {
    exerciseHistory.add(name.trim());
  }
}
