import { catalog } from '../lib/languages.ts';
import type { PageId } from '../lib/pages.ts';
import type { TaskId } from '../lib/tasks.ts';
import { languageName } from '../lib/variants.ts';
import { translator, type MessageKey } from './index.ts';

type Named = `tasks/${TaskId}/` | `languages/${string}/` | `languages/${string}/compare/${string}`;

const TEXTS: Record<Exclude<PageId, Named>, [MessageKey, MessageKey]> = {
  '': ['nav.home', 'meta.description'],
  'tasks/': ['tasks.title', 'tasks.lead'],
  'results/': ['results.title', 'results.lead'],
  'languages/': ['languages.title', 'languages.lead'],
  'explorer/': ['explorer.title', 'explorer.lead'],
  'insights/': ['insights.title', 'insights.lead'],
  'method/': ['method.title', 'method.lead'],
  'contribute/': ['contribute.title', 'contribute.lead'],
  'about/': ['about.title', 'about.lead'],
  'license/': ['license.title', 'license.lead'],
  'support/': ['support.title', 'support.lead'],
  'components/': ['components.title', 'components.lead'],
};

/** Title and summary of a page, used wherever the page is named: head, llms.txt. */
export function pageText(locale: string, page: PageId): { title: string; description: string } {
  const t = translator(locale);
  const task = /^tasks\/(.+)\/$/.exec(page)?.[1] as TaskId | undefined;
  if (task) return { title: task, description: t(`task.${task}.summary`) };
  const [, language, compare] = /^languages\/([^/]+)\/(compare\/)?/.exec(page) ?? [];
  if (language) {
    const name = languageName(catalog, language);
    if (!compare) return { title: name, description: `${name}: ${t('language.lead')}` };
    const title = t('compare.title').replace('{language}', name);
    return { title, description: `${title}. ${t('compare.lead')}` };
  }
  const [title, description] = TEXTS[page as keyof typeof TEXTS];
  return { title: t(title), description: t(description) };
}
