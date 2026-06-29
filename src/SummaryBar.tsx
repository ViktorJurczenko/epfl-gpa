import { gradeTierTextClass } from './gradeTier';

interface SummaryBarProps {
  /** Number of semester entries currently added. */
  semesterCount: number;
  /** Total ECTS credits counted toward the average (excludes disabled courses). */
  totalCredits: number;
  /** Overall weighted average, or null if nothing counts toward it yet. */
  average: number | null;
}

// Compact "at a glance" stats shown right under the title, so the numbers
// that matter most — especially the overall average — are visible without
// scrolling past every semester block added below.
function SummaryBar({ semesterCount, totalCredits, average }: SummaryBarProps) {
  return (
    <div className="row text-center g-3 mb-4">
      <div className="col-4">
        <div className="card h-100">
          <div className="card-body py-3">
            <div className="text-muted small">Semesters</div>
            <div className="fs-3 fw-semibold">{semesterCount}</div>
          </div>
        </div>
      </div>
      <div className="col-4">
        <div className="card h-100">
          <div className="card-body py-3">
            <div className="text-muted small">Credits</div>
            <div className="fs-3 fw-semibold">{totalCredits}</div>
          </div>
        </div>
      </div>
      <div className="col-4">
        <div className="card h-100 border-dark">
          <div className="card-body py-3">
            <div className="text-muted small">Overall Average</div>
            <div className={`fs-3 fw-semibold ${average !== null ? gradeTierTextClass(average) : ''}`}>
              {average !== null ? average : '—'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SummaryBar;
