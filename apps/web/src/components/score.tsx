import type { SeniorityFit } from '@/lib/api-values';
import { FIT_LABELS } from '@/lib/labels';
import { scoreBand, type ScoreBand } from '@/lib/score-bands';

// The darker the box, the better the fit.
const BOX_TONES: Record<ScoreBand, string> = {
  strong: 'bg-score-strong text-score-strong-ink',
  good: 'bg-score-good text-score-good-ink',
  stretch: 'bg-score-stretch text-score-stretch-ink',
  poor: 'bg-score-poor text-score-poor-ink',
};

// A row of the list gets the small box. A posting's own page gets the big
// one, next to its title.
const BOX_SIZES = {
  row: 'size-11 rounded-md text-lg',
  page: 'size-16 rounded-lg text-[1.75rem]',
};

// The score in a square box, shaded by its band.
export function ScoreBox({
  value,
  size = 'row',
}: {
  value: number;
  size?: keyof typeof BOX_SIZES;
}) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center leading-none font-bold tabular-nums font-stretch-[112%] ${BOX_SIZES[size]} ${BOX_TONES[scoreBand(value)]}`}
    >
      {/* Nothing on screen labels the number, so a screen reader needs to
          hear what it is. */}
      <span className="sr-only">Score </span>
      {value}
    </div>
  );
}

const FIT_DOTS: Record<SeniorityFit, string> = {
  good: 'bg-fit-good',
  stretch: 'bg-fit-stretch',
  too_senior: 'bg-fit-off',
  too_junior: 'bg-fit-off',
  unclear: 'bg-fit-unclear',
};

// A colored dot and the word. The word carries the meaning, the dot only
// makes a column of them quicker to scan.
export function Fit({ fit }: { fit: SeniorityFit }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span aria-hidden className={`size-2 rounded-full ${FIT_DOTS[fit]}`} />
      {FIT_LABELS[fit]}
    </span>
  );
}
