import { gradeTierTextClass } from '../../domain/gradeTier';
import {
  PROPEDEUTIC_REQUIRED_CREDITS,
  BACHELOR_CYCLE_REQUIRED_CREDITS,
} from '../../domain/gradeMath';
import type { CycleCredits } from '../../domain/gradeMath';
import { useTranslation } from '../../i18n/i18n';

interface SummaryBarProps {
  /** Number of semester entries currently added. */
  semesterCount: number;
  /** Credits validated (passed, non-disabled) so far in each cycle. */
  cycleCredits: CycleCredits;
  /** Overall weighted average, or null if nothing counts toward it yet. */
  average: number | null;
}

// Compact "at a glance" stats shown right under the title, so the numbers
// that matter most — especially the overall average — are visible without
// scrolling past every semester block added below. Credits are shown as
// progress toward the two thresholds that actually matter for graduation
// (60 validated in the propedeutic cycle, 120 in the Bachelor cycle)
// rather than a flat "credits attempted" count -- a flat total didn't say
// anything about whether the cycle was actually on track to pass.
function SummaryBar({ semesterCount, cycleCredits, average }: SummaryBarProps) {
  const { t } = useTranslation();
  const { propedeuticEarned, bachelorCycleEarned } = cycleCredits;
  const propedeuticDone = propedeuticEarned >= PROPEDEUTIC_REQUIRED_CREDITS;
  const bachelorCycleDone = bachelorCycleEarned >= BACHELOR_CYCLE_REQUIRED_CREDITS;

  return (
    <div className="row text-center g-3 mb-4">
      <div className="col-6 col-md-3">
        <div className="card h-100">
          <div className="card-body py-3">
            <div className="text-muted small">{t('summary.semesters')}</div>
            <div className="fs-3 fw-semibold">{semesterCount}</div>
          </div>
        </div>
      </div>
      <div className="col-6 col-md-3">
        <div className="card h-100" title={t('summary.propedeuticTooltip')}>
          <div className="card-body py-3">
            <div className="text-muted small">{t('summary.propedeuticCycle')}</div>
            <div className={`fs-3 fw-semibold ${propedeuticDone ? 'text-success' : ''}`}>
              {propedeuticEarned}/{PROPEDEUTIC_REQUIRED_CREDITS}
            </div>
          </div>
        </div>
      </div>
      <div className="col-6 col-md-3">
        <div className="card h-100" title={t('summary.bachelorCycleTooltip')}>
          <div className="card-body py-3">
            <div className="text-muted small">{t('summary.bachelorCycle')}</div>
            <div className={`fs-3 fw-semibold ${bachelorCycleDone ? 'text-success' : ''}`}>
              {bachelorCycleEarned}/{BACHELOR_CYCLE_REQUIRED_CREDITS}
            </div>
          </div>
        </div>
      </div>
      <div className="col-6 col-md-3">
        <div className="card h-100 border-dark">
          <div className="card-body py-3">
            <div className="text-muted small">{t('summary.overallAverage')}</div>
            <div
              className={`fs-3 fw-semibold ${average !== null ? gradeTierTextClass(average) : ''}`}
            >
              {average !== null ? average : '—'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SummaryBar;
