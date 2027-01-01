import { useMemo } from 'react';
import { computeBlocAverages, computeRequirementStatuses } from '../../domain/gradeMath';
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
  /** Says bloc or requirement before the name, since both can have the same one. */
  key: string;
  label: string;
  valueText: string;
  valueBadgeClass: string;
  passed: boolean;
  tooltip: string;
}

type Translate = ReturnType<typeof useTranslation>['t'];

/**
 * Turns a list of courses into a text that identifies it, to compare two lists.
 *
 * @param courseNames the exact names of the courses. The array is not changed
 * @returns the same text for two lists of the same courses, whatever their order
 */
function courseListSignature(courseNames: string[]): string {
  return [...courseNames].sort((a, b) => a.localeCompare(b)).join('|');
}

/**
 * Chooses the value of a chip that shows an average.
 *
 * @param average the average, or null when no course counts
 * @returns the average with the colour of its grade tier, or a neutral "--"
 */
function averageBadge(average: number | null): Pick<DisplayChip, 'valueText' | 'valueBadgeClass'> {
  if (average === null) return { valueText: '--', valueBadgeClass: 'text-bg-secondary' };
  return { valueText: `${average}`, valueBadgeClass: gradeTierBadgeClass(average) };
}

/**
 * Builds the chip of a bloc without a formal requirement.
 *
 * @param bloc the bloc's average, as the grade rules compute it
 * @returns a chip that is never marked as passed, since no pass rule is modeled
 */
function blocChip(bloc: BlocAverage): DisplayChip {
  return {
    key: `bloc:${bloc.blocName}`,
    label: bloc.blocName,
    ...averageBadge(bloc.average),
    passed: false,
    tooltip: `${bloc.totalCredits} ECTS`,
  };
}

/**
 * Builds the chip of a block requirement: its average, with the missing courses
 * in the tooltip.
 *
 * @param status the state of the block, as the grade rules compute it
 * @param t the translation function of the current language
 * @returns the chip, marked as passed when the block is
 */
function blockRequirementChip(status: BlockRequirementStatus, t: Translate): DisplayChip {
  const credits = `${status.totalCredits} ECTS`;
  return {
    key: `requirement:${status.name}`,
    label: status.name,
    ...averageBadge(status.average),
    passed: status.passed,
    tooltip:
      status.missingCourses.length > 0
        ? `${credits} · ${t('blocPanel.missing')} ${status.missingCourses.join(', ')}`
        : credits,
  };
}

/**
 * Builds the chip of a group requirement: its earned and required ECTS credits.
 *
 * @param status the state of the group, as the grade rules compute it
 * @returns the chip, marked as passed when the group is
 */
function groupRequirementChip(status: GroupRequirementStatus): DisplayChip {
  return {
    key: `requirement:${status.name}`,
    label: status.name,
    valueText: `${status.earnedCredits}/${status.requiredCredits} ECTS`,
    valueBadgeClass: status.passed ? 'text-bg-success' : 'text-bg-secondary',
    passed: status.passed,
    tooltip: `${status.earnedCredits} of ${status.requiredCredits} ECTS acquired`,
  };
}

/**
 * Tells whether a requirement is worth showing yet.
 *
 * @param status the state of the requirement
 * @returns for a block, true once one of its courses counts. For a group, true
 * once a semester offering one of its courses is added
 */
function isRequirementStarted(status: RequirementStatus): boolean {
  return status.kind === 'block' ? status.totalCredits > 0 : status.hasAvailableSemester;
}

/**
 * Builds the chip of a requirement of either kind.
 *
 * @param status the state of the requirement
 * @param t the translation function of the current language
 * @returns the chip of the block or of the group
 */
function requirementChip(status: RequirementStatus, t: Translate): DisplayChip {
  return status.kind === 'block' ? blockRequirementChip(status, t) : groupRequirementChip(status);
}

/**
 * The strip of chips above the semesters: for each bloc or requirement the user
 * has started, its average (or its credits for a group), and a checkmark once a
 * requirement is passed. It is a wrapping row rather than cards, since a full
 * Bachelor can have a dozen of them.
 *
 * @param props described in BlocPanelProps
 * @returns the strip, or null while there is nothing to show
 */
function BlocPanel({ program, semesterEntries }: BlocPanelProps) {
  const { t } = useTranslation();

  const chips = useMemo((): DisplayChip[] => {
    // A bloc's plain average chip is redundant once a formal requirement
    // covers the exact same set of courses -- matched by comparing course
    // *lists*, not names. Several requirements reuse a bloc's courses
    // verbatim but give it a more descriptive display name (e.g. "Bloc 2
    // (Sciences de l'environnement I)" vs the bloc's plain "Bloc 2"),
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
