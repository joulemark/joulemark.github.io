// The facts about the tasks come from `samples`. This list sets their order on the site; the build
// fails when it differs from the tasks at the pinned commit.
export const TASK_IDS = [
  'n-body',
  'binary-trees',
  'fannkuch-redux',
  'spectral-norm',
  'json-transform',
] as const;
export type TaskId = (typeof TASK_IDS)[number];
