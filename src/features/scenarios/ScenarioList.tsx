/**
 * The "Saved scenarios" section under the calculator: a card per scenario with
 * its averages, the last failed change, and the buttons to start a new one.
 * It only displays: App.tsx passes the data and handles every action.
 */

import Button from '../../components/ui/buttons/Button';
import { TrashIcon, EditIcon } from '../../components/ui/icons/Icons';
import { getProgram } from '../../catalog/programs';
import {
  computeAverageForCourses,
  computeBlocAverages,
  computeRequirementStatuses,
} from '../../domain/gradeMath';
import { gradeTierBadgeClass } from '../../domain/gradeTier';
import { useTranslation } from '../../i18n/i18n';
import NewScenarioButtons from './NewScenarioButtons';
import type { ScenarioChange } from './scenarioFailures';
import type { Scenario } from './scenarios';

interface ScenarioListProps {
  scenarios: Scenario[];
  /** The failed change to show above the list, or null. */
  error: ScenarioChange | null;
  onRetry: () => void;
  onDismissError: () => void;
  onOpen: (scenario: Scenario) => void;
  onDelete: (scenario: Scenario) => void;
  /** Whether there is a current calculation to duplicate. */
  canDuplicate: boolean;
  onCreateBlank: () => void;
  onDuplicateCurrent: () => void;
}

/**
 * The list of saved scenarios. It is shown even without any, so the buttons to
 * create one are always reachable.
 *
 * @param props described in ScenarioListProps
 * @returns the section
 */
function ScenarioList({
  scenarios,
  error,
  onRetry,
  onDismissError,
  onOpen,
  onDelete,
  canDuplicate,
  onCreateBlank,
  onDuplicateCurrent,
}: ScenarioListProps) {
  const { t } = useTranslation();

  return (
    <div className="mb-4">
      <h3 className="h5 mb-3">{t('app.savedScenarios')}</h3>
      {error && (
        <div
          className="alert alert-danger d-flex justify-content-between align-items-center gap-2"
          role="alert"
        >
          <span>
            {t(error.action === 'save' ? 'app.scenarioSaveFailed' : 'app.scenarioDeleteFailed', {
              name: error.scenario.name,
            })}
          </span>
          <div className="d-flex gap-2 flex-shrink-0">
            <Button variant="outline-danger" size="sm" onClick={onRetry}>
              {t('app.retry')}
            </Button>
            <button
              type="button"
              className="btn-close"
              aria-label={t('app.dismiss')}
              onClick={onDismissError}
            />
          </div>
        </div>
      )}
      <div className="card mb-3">
        <div className="card-body p-0">
          {scenarios.map((scenario, index) => (
            <ScenarioCard
              key={scenario.id}
              scenario={scenario}
              isLast={index === scenarios.length - 1}
              onOpen={onOpen}
              onDelete={onDelete}
            />
          ))}
          <div className="p-3">
            <NewScenarioButtons
              canDuplicate={canDuplicate}
              onCreateBlank={onCreateBlank}
              onDuplicateCurrent={onDuplicateCurrent}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

interface ScenarioCardProps {
  scenario: Scenario;
  /** The last card has no line below it. */
  isLast: boolean;
  onOpen: (scenario: Scenario) => void;
  onDelete: (scenario: Scenario) => void;
}

/**
 * One saved scenario: its name, program and averages, and the buttons to open
 * or delete it.
 *
 * @param props described in ScenarioCardProps
 * @returns the card
 */
function ScenarioCard({ scenario, isLast, onOpen, onDelete }: ScenarioCardProps) {
  const { t } = useTranslation();
  const average = computeAverageForCourses(scenario.semesterEntries.flatMap((e) => e.courses));
  const program = getProgram(scenario.bachelor);
  const blocAverages = computeBlocAverages(program, scenario.semesterEntries);
  const requirementStatuses = computeRequirementStatuses(program, scenario.semesterEntries);
  const passedRequirements = requirementStatuses.filter((r) => r.passed).length;
  return (
    <div className={`p-3 ${isLast ? '' : 'border-bottom'}`}>
      <div className="d-flex justify-content-between align-items-center gap-2">
        <div className="me-2" style={{ minWidth: 0 }}>
          <div className="fw-semibold">{scenario.name}</div>
          <div className="small text-secondary">
            {scenario.bachelor || t('app.noBachelorSelected')}
          </div>
        </div>
        <div className="d-flex align-items-center gap-2 flex-shrink-0">
          <span
            className={`badge rounded-pill ${average !== null ? gradeTierBadgeClass(average) : 'text-bg-secondary'}`}
          >
            {average ?? '--'}
          </span>
          <Button
            variant="outline-secondary"
            className="rounded-circle p-0 border-0 d-flex align-items-center justify-content-center"
            style={{ width: '28px', height: '28px' }}
            ariaLabel={t('app.editScenario')}
            onClick={() => onOpen(scenario)}
          >
            <EditIcon size={14} />
          </Button>
          <Button
            variant="outline-danger"
            className="rounded-circle p-0 border-0 d-flex align-items-center justify-content-center"
            style={{ width: '28px', height: '28px' }}
            ariaLabel={t('app.deleteScenario')}
            onClick={() => onDelete(scenario)}
          >
            <TrashIcon size={14} />
          </Button>
        </div>
      </div>
      {(requirementStatuses.length > 0 || blocAverages.length > 0) && (
        <div className="d-flex flex-wrap align-items-center gap-2 mt-2">
          {requirementStatuses.length > 0 && (
            <span className="badge rounded-pill bg-body-secondary border">
              {passedRequirements}/{requirementStatuses.length} {t('app.requirementsMet')}
            </span>
          )}
          {blocAverages.map((b) => (
            <span key={b.blocName} className="d-flex align-items-center gap-1">
              <span className="small text-secondary">{b.blocName}</span>
              <span
                className={`badge rounded-pill ${b.average !== null ? gradeTierBadgeClass(b.average) : 'text-bg-secondary'}`}
                style={{ fontSize: '0.72rem' }}
              >
                {b.average ?? '--'}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default ScenarioList;
