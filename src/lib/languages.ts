import data from '../data/variants.json';
import { parseCatalog } from './variants.ts';

/** Invented sample data until results exist. Validated when the site is built. */
export const catalog = parseCatalog(data);
export const LANGUAGE_IDS = Object.keys(catalog.languages);
