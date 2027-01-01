export const TASK_IDS = ['n-body', 'binary-trees', 'json-transform'] as const;
export type TaskId = (typeof TASK_IDS)[number];
