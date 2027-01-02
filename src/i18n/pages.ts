import type { PageId } from '../lib/pages.ts';
import type { TaskId } from '../lib/tasks.ts';
import { translator, type MessageKey } from './index.ts';

const TEXTS: Record<Exclude<PageId, `tasks/${TaskId}/`>, [MessageKey, MessageKey]> = {
  '': ['nav.home', 'meta.description'],
  'tasks/': ['tasks.title', 'tasks.lead'],
  'results/': ['results.title', 'results.lead'],
  'explorer/': ['explorer.title', 'explorer.lead'],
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
  const [title, description] = TEXTS[page as keyof typeof TEXTS];
  return { title: t(title), description: t(description) };
}
