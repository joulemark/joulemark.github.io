import {
  differsOnlyIn,
  groups,
  ratio,
  rows,
  type Catalog,
  type Dimension,
  type Group,
  type Row,
} from './variants.ts';

/** One measured variant as a chart shows it. */
export type Point = Row & { language: string };

/** What a chart may state. `undefined` means that it only names what it shows. */
export type Claim = 'lower' | 'higher' | 'same' | 'tradeoff' | undefined;

export interface Insight {
  /** Task, input size, and machine that all points share. */
  group: Group;
  points: Point[];
  /** The first of `points`, which names what the chart is about. */
  lead: Point;
  claim: Claim;
}

export interface Insights {
  energyTime?: Insight;
  /** Oldest version first; the claim is about the newest. */
  versions?: Insight;
  /** JIT first, then AOT; the claim is about AOT. */
  execution?: Insight;
  /** Lowest core count first; the claim is about the highest. */
  cores?: Insight;
}

/** No statement about results that are not current. */
const current = (...chosen: Point[]) => chosen.every((point) => point.result.status === 'current');

/** How the energy of `other` relates to `base`. Overlapping intervals are no clear difference. */
function compare(base: Point, other: Point): Claim {
  if (!current(base, other)) return undefined;
  const factor = ratio(base.result.energyJoules, other.result.energyJoules);
  if (factor === null) return 'same';
  return factor < 1 ? 'lower' : 'higher';
}

/** The first current variant of each language, all on one core. */
function energyTime(catalog: Catalog, group: Group, all: Point[]): Insight | undefined {
  const chosen = Object.keys(catalog.languages)
    .flatMap(
      (id) =>
        all.find((point) => point.language === id && current(point) && point.variant.cores === 1) ??
        [],
    )
    .toSorted((a, b) => a.result.seconds.median - b.result.seconds.median);
  const [lead] = chosen;
  if (!lead || chosen.length < 2) return undefined;
  const ordered = chosen.every((point, index) => {
    const previous = chosen[index - 1];
    return !previous || compare(previous, point) === 'higher';
  });
  return { group, points: chosen, lead, claim: ordered ? 'lower' : undefined };
}

/** The first set of variants of one language that differ in `dimension` and in nothing else. */
function related(
  all: Point[],
  dimension: Dimension,
  fits: (point: Point) => boolean,
): Point[] | undefined {
  for (const base of all.filter(fits)) {
    const others = all.filter(
      (point) =>
        point.language === base.language &&
        fits(point) &&
        differsOnlyIn(base.variant, point.variant, dimension),
    );
    if (others.length > 0) return [base, ...others];
  }
  return undefined;
}

function insight(
  group: Group,
  points: Point[] | undefined,
  claim: (base: Point, other: Point) => Claim,
): Insight | undefined {
  const lead = points?.[0];
  const last = points?.at(-1);
  return points && lead && last ? { group, points, lead, claim: claim(lead, last) } : undefined;
}

function versions(group: Group, all: Point[]): Insight | undefined {
  const points = related(all, 'version', () => true)?.toSorted((a, b) =>
    a.variant.version.localeCompare(b.variant.version, 'en', { numeric: true }),
  );
  return insight(group, points, compare);
}

function execution(group: Group, all: Point[]): Insight | undefined {
  const points = related(
    all,
    'runtimeMode',
    (point) => current(point) && ['JIT', 'AOT'].includes(point.variant.runtimeMode),
  )?.toSorted((a, b) => b.variant.runtimeMode.localeCompare(a.variant.runtimeMode));
  return insight(group, points, compare);
}

function cores(group: Group, all: Point[]): Insight | undefined {
  const points = related(all, 'cores', (point) => current(point))?.toSorted(
    (a, b) => a.variant.cores - b.variant.cores,
  );
  return insight(group, points, (base, most) => {
    const claim = compare(base, most);
    const faster = most.result.seconds.median < base.result.seconds.median;
    return claim === 'higher' && faster ? 'tradeoff' : claim;
  });
}

/**
 * One example per question, all from the first task, input size, and machine that the reference
 * language was measured with. There is no ranking across tasks or machines.
 */
export function insights(catalog: Catalog): Insights {
  const [group] = groups(catalog, catalog.reference.language);
  if (!group) return {};
  const all = Object.keys(catalog.languages).flatMap((language) =>
    rows(catalog, language, group).map((row) => ({ ...row, language })),
  );
  const found = {
    energyTime: energyTime(catalog, group, all),
    versions: versions(group, all),
    execution: execution(group, all),
    cores: cores(group, all),
  };
  return Object.fromEntries(Object.entries(found).filter(([, value]) => value));
}
