import { useMemo } from 'react';
import { computeBlocAverages, computeRequirementStatuses } from '../../domain/gradeMath';
import { formatBlocChip } from '../../catalog/BlocDatabase';
import { gradeTierBadgeClass } from '../../domain/gradeTier';
import { CheckIcon } from '../../components/ui/icons/Icons';
import { useTranslation } from '../../i18n/i18n';
import type {
  BlocAverage,
  BlockRequirementStatus,
  GroupRequirementStatus,
  RequirementStatus,
} from '../../domain/gradeMath';
import type { Program } from '../../domain/program';
import type { SemesterEntry } from '../../domain/types';

interface BlocPanelProps {
  program: Program;
  semesterEntries: SemesterEntry[];
}

// One chip in the strip below. A bloc average and its formal pass/fail
// requirement (when the program has one modeled -- see
// RequirementsDatabase.ts) are two facts about the same thing, so they're
// rendered as a single chip rather than two separate ones: `valueText` is
// the weighted average (blocks) or earned/required credits (groups), and
// `passed` (when known) adds a small checkmark rather than a text pill --
// keeping each chip to a name and a couple of glyphs. ECTS credits and any
// missing-courses detail move into the hover tooltip instead of their own
// line, since that's supplementary detail rather than the headline fact.
interface DisplayChip {
  key: string;
  label: string;
  valueText: string;
  valueBadgeClass: string;
  passed: boolean;
  tooltip: string;
}

type Translate = ReturnType<typeof useTranslation>['t'];

/** The same text for two lists holding the same courses, whatever their order. */
function courseListSignature(courseNames: string[]): string {
  return [...courseNames].sort((a, b) => a.localeCompare(b)).join('|');
}

/** An average and the colour of its grade tier, or a neutral "--" without one. */
function averageBadge(average: number | null): Pick<DisplayChip, 'valueText' | 'valueBadgeClass'> {
  if (average === null) return { valueText: '--', valueBadgeClass: 'text-bg-secondary' };
  return { valueText: `${average}`, valueBadgeClass: gradeTierBadgeClass(average) };
}

function blocChip(bloc: BlocAverage): DisplayChip {
  return {
    key: bloc.blocName,
    label: formatBlocChip(bloc.blocName),
    ...averageBadge(bloc.average),
    passed: false,
    tooltip: `${bloc.totalCredits} ECTS`,
  };
}

function blockRequirementChip(status: BlockRequirementStatus, t: Translate): DisplayChip {
  const credits = `${status.totalCredits} ECTS`;
  return {
    key: status.name,
    label: status.name,
    ...averageBadge(status.average),
    passed: status.passed,
    tooltip:
      status.missingCourses.length > 0
        ? `${credits} · ${t('blocPanel.missing')} ${status.missingCourses.join(', ')}`
        : credits,
  };
}

function groupRequirementChip(status: GroupRequirementStatus): DisplayChip {
  return {
    key: status.name,
    label: status.name,
    valueText: `${status.earnedCredits}/${status.requiredCredits} ECTS`,
    valueBadgeClass: status.passed ? 'text-bg-success' : 'text-bg-secondary',
    passed: status.passed,
    tooltip: `${status.earnedCredits} of ${status.requiredCredits} ECTS acquired`,
  };
}

/** A block shows once one of its courses is added, a group once a semester
 * offering one of its courses is. */
function isRequirementStarted(status: RequirementStatus): boolean {
  return status.kind === 'block' ? status.totalCredits > 0 : status.hasAvailableSemester;
}

function requirementChip(status: RequirementStatus, t: Translate): DisplayChip {
  return status.kind === 'block' ? blockRequirementChip(status, t) : groupRequirementChip(status);
}

// Compact strip showing, for each EPFL bloc/requirement the user has
// touched, its weighted average (or earned/required credits for a group)
// and -- for programs with requirements modeled in RequirementsDatabase.ts
// -- whether it's formally passed. Deliberately not wrapped in a card: with
// up to a dozen blocs/requirements across a full Bachelor, a card-per-row
// layout got bulky fast, and a flat, wrapping row of chips reads just as
// clearly in a fraction of the vertical space.
function BlocPanel({ program, semesterEntries }: BlocPanelProps) {
  const { t } = useTranslation();

  const chips = useMemo((): DisplayChip[] => {
    // A bloc's plain average chip is redundant once a formal requirement
    // covers the exact same set of courses -- matched by comparing course
    // *lists*, not names. Several requirements reuse a bloc's courses
    // verbatim but give it a more descriptive display name (e.g. "Bloc 2
    // (Sciences de l'environnement I)" vs BlocDatabase's plain "Block 2"),
    // so a name-based comparison would miss the overlap and show both.
    const requirementCourseSignatures = new Set(
      program.requirements.map((requirement) => courseListSignature(requirement.courses)),
    );

    const blocChips = computeBlocAverages(program, semesterEntries)
      .filter((bloc) => {
        const blocCourses = program.blocs[bloc.blocName] ?? [];
        return !requirementCourseSignatures.has(courseListSignature(blocCourses));
      })
      .map((bloc) => blocChip(bloc));

    const requirementChips = computeRequirementStatuses(program, semesterEntries)
      .filter((status) => isRequirementStarted(status))
      .map((status) => requirementChip(status, t));

    return [...blocChips, ...requirementChips];
  }, [program, semesterEntries, t]);

  // Don't render anything if there's nothing to show yet.
  if (chips.length === 0) return null;

  return (
    <div
      className="d-flex flex-wrap align-items-center gap-2 mb-4"
      aria-label={t('blocPanel.title')}
    >
      {chips.map((chip) => (
        <div
          key={chip.key}
          title={chip.tooltip}
          className="badge d-flex align-items-center gap-2 bg-body-secondary text-body border fw-normal fs-6 py-2 px-3"
        >
          <span>{chip.label}</span>
          <span
            className={`badge rounded-pill fs-6 ${chip.valueBadgeClass}`}
            style={{ minWidth: '2.75rem', textAlign: 'center' }}
          >
            {chip.valueText}
          </span>
          {chip.passed && (
            <span className="text-success" aria-label={t('blocPanel.passed')}>
              <CheckIcon size={17} />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

export default BlocPanel;
