export interface Link {
  title: string;
  url: string;
  description?: string;
}

export interface Section {
  title: string;
  links: readonly Link[];
}

/** Translations are contributed by others: a text must not add lines or links of its own. */
const text = (value: string) => value.replace(/\s+/g, ' ').replace(/[[\]\\]/g, '\\$&');

const item = ({ title, url, description }: Link) =>
  `- [${text(title)}](${url})${description ? `: ${text(description)}` : ''}`;

/** An overview for language models in the format of <https://llmstxt.org/>. */
export function llmsTxt(
  summary: string,
  notes: readonly string[],
  sections: readonly Section[],
): string {
  return [
    '# Joulemark',
    '',
    `> ${text(summary)}`,
    ...notes.flatMap((note) => ['', text(note)]),
    ...sections.flatMap(({ title, links }) => ['', `## ${text(title)}`, '', ...links.map(item)]),
    '',
  ].join('\n');
}
