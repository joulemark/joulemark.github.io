import data from '../data/sample.json';
import taskData from '../data/tasks.json';
import { datasetInput, resultsInput } from './derive.ts';
import { parseDataset, type Category } from './factors.ts';
import { parseResults } from './results.ts';
import { parseCatalog } from './variants.ts';

const categories = Object.fromEntries(
  Object.entries(taskData.tasks).map(([id, task]) => [id, task.category as Category]),
);

/** Invented sample data until results exist: one source, validated when the site is built. */
export const catalog = parseCatalog(data);
export const LANGUAGE_IDS = Object.keys(catalog.languages);
export const resultSet = parseResults(resultsInput(catalog), categories);
export const dataset = parseDataset(datasetInput(catalog, categories));
