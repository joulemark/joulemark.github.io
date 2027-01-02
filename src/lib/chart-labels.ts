// Places the labels of a point chart at build time, so that none overlaps another. The font is
// monospaced and the plot height fixed, so the label boxes are known. Only the width varies: labels
// that are apart in the narrowest plot stay apart in every wider one.

/** Plot width on a 320 px screen with a classic scrollbar. */
const WIDTH = 208;
export const PLOT_HEIGHT = 200;
/** Space of the chart above the plot, which holds the y-axis text. */
export const HEADROOM = 56;
/** Advance of one 14 px character, including the 0.12em that WCAG 1.4.12 lets users add. */
const CHARACTER = 10.1;
/** Extent of a text line above and below its baseline. */
const ASCENT = 15;
const DESCENT = 5;
/** Baselines next to a marker, relative to its center. */
const ABOVE = -14;
const BELOW = 24;
/** Baseline that centers a label on its marker, to measure distances from. */
const CENTER = (ASCENT - DESCENT) / 2;

export type Anchor = 'start' | 'middle' | 'end';

export interface LabelPoint {
  /** Position from the left and from the bottom, in percent of the plot. */
  x: number;
  y: number;
  text: string;
}

export interface Label {
  anchor: Anchor;
  /** Baseline of the text, relative to the marker. */
  dy: number;
  /** Ends of the line from the marker to a label that is not in its usual place. */
  leader?: [number, number];
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const overlap = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

function textBox(x: number, baseline: number, text: string, anchor: Anchor): Box {
  const width = text.length * CHARACTER;
  const left = x - (anchor === 'start' ? 0 : anchor === 'middle' ? width / 2 : width);
  return { left, right: left + width, top: baseline - ASCENT, bottom: baseline + DESCENT };
}

/**
 * One label per point, above its marker if there is room. `axes` are the texts above the plot and
 * at both ends below it. `height` is how far below the top of the plot the lowest text reaches.
 */
export function placeLabels(
  points: LabelPoint[],
  axes: { yEnd: string; xStart: string; xEnd: string },
): { labels: Label[]; height: number } {
  const at = points.map(({ x, y }) => ({
    x: (x / 100) * WIDTH,
    y: ((100 - y) / 100) * PLOT_HEIGHT,
  }));
  const markers = at.map(({ x, y }) => ({ left: x - 7, right: x + 7, top: y - 7, bottom: y + 7 }));
  const taken: Box[] = [
    // The y-axis text starts at the left edge of the chart, left of the plot.
    textBox((-6 / 88) * WIDTH, 16 - HEADROOM, axes.yEnd, 'start'),
    textBox(0, PLOT_HEIGHT + 24, axes.xStart, 'start'),
    textBox(WIDTH, PLOT_HEIGHT + 24, axes.xEnd, 'end'),
  ];
  let height = PLOT_HEIGHT + 24 + DESCENT;

  const labels = points.map(({ x, text }, index): Label => {
    const point = at[index] as { x: number; y: number };
    const anchor = x > 60 ? 'end' : x < 20 ? 'start' : 'middle';
    const others = [...taken, ...markers];
    const free = (dy: number) => {
      const box = textBox(point.x, point.y + dy, text, anchor);
      return (
        box.top >= -HEADROOM &&
        box.bottom <= PLOT_HEIGHT &&
        !others.some((other) => overlap(box, other))
      );
    };
    // Next to the marker, else just above or below whatever is in the way, as near as possible.
    const nearby = others
      .flatMap(({ top, bottom }) => [
        Math.floor(top - DESCENT - point.y),
        Math.ceil(bottom + ASCENT - point.y),
      ])
      .sort((a, b) => Math.abs(a - CENTER) - Math.abs(b - CENTER));
    // A crowded plot continues below everything else, where there is always room.
    const dy =
      [ABOVE, BELOW, ...nearby].find(free) ??
      Math.ceil(Math.max(...taken.map((box) => box.bottom)) + ASCENT - point.y);
    taken.push(textBox(point.x, point.y + dy, text, anchor));
    height = Math.max(height, point.y + dy + DESCENT);
    if (dy === ABOVE) return { anchor, dy };
    return { anchor, dy, leader: dy < 0 ? [-7, dy + DESCENT] : [7, dy - ASCENT] };
  });
  return { labels, height };
}
