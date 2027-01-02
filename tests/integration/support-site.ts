// Builds the site with funding switched on into the given directory, without changing any source.
// A synthetic provider link stands in for a real account.
import { build } from 'astro';

const outDir = process.argv[2];
if (!outDir) throw new Error('Usage: support-site.ts <directory>');

const replacements = [
  ['SUPPORT: boolean = false', 'SUPPORT: boolean = true'],
  [
    'SUPPORT_LINKS: readonly { label: string; href: string }[] = []',
    'SUPPORT_LINKS = [{ label: "Example provider", href: "https://example.org/fund" }]',
  ],
] as const;

await build({
  outDir,
  logLevel: 'error',
  vite: {
    plugins: [
      {
        name: 'enable-support',
        enforce: 'pre',
        transform(code: string, id: string) {
          if (!id.endsWith('/src/lib/site.ts')) return null;
          return replacements.reduce((source, [off, on]) => {
            if (!source.includes(off)) throw new Error(`Missing in site.ts: ${off}`);
            return source.replace(off, on);
          }, code);
        },
      },
    ],
  },
});
