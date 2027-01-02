// Writes src/data/tasks.json from `samples` at the commit in src/data/samples-pin.json.
import { generate } from '../src/lib/samples.ts';
import { TASK_IDS } from '../src/lib/task-ids.ts';

generate({
  pinFile: 'src/data/samples-pin.json',
  outputFile: 'src/data/tasks.json',
  cacheDirectory: 'node_modules/.cache/samples.git',
  ids: TASK_IDS,
});
