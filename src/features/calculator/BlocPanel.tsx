import { useMemo } from 'react';
import { computeBlocAverages, computeRequirementStatuses } from '../../domain/gradeMath';
import blocDatabase, { formatBlocChip } from '../../catalog/BlocDatabase';
import requirementsDatabase from '../../catalog/RequirementsDatabase';
import { gradeTierBadgeClass } from '../../domain/gradeTier';
import { CheckIcon } from '../../components/ui/icons/Icons';
import { useTranslation } from '../../i18n/i18n';
import type { SemesterEntry } from '../../domain/types';

interface BlocPanelProps {
  bachelor: string;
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

// Compact strip showing, for each EPFL bloc/requirement the user has
// touched, its weighted average (or earned/required credits for a group)
// and -- for programs with requirements modeled in RequirementsDatabase.ts
// -- whether it's formally passed. Deliberately not wrapped in a card: with
// up to a dozen blocs/requirements across a full Bachelor, a card-per-row
// layout got bulky fast, and a flat, wrapping row of chips reads just as
// clearly in a fraction of the vertical space.
function BlocPanel({ bachelor, semesterEntries }: BlocPanelProps) {
  const { t } = useTranslation();

  const chips = useMemo((): DisplayChip[] => {
    const blocAverages = computeBlocAverages(bachelor, semesterEntries);
    const requirementStatuses = computeRequirementStatuses(bachelor, semesterEntries);

    // A bloc's plain average chip is redundant once a formal requirement
    // covers the exact same set of courses -- matched by comparing course
    // *lists*, not names. Several requirements reuse a bloc's courses
    // verbatim but give it a more descriptive display name (e.g. "Bloc 2
    // (Sciences de l'environnement I)" vs BlocDatabase's plain "Block 2"),
    // so a name-based comparison would miss the overlap and show both.
    const requirementCourseSignatures = new Set(
      (requirementsDatabase[bachelor] ?? []).map((req) => [...req.courses].sort().join('|')),
    );
    const blocsForBachelor = blocDatabase[bachelor] ?? {};

    const result: DisplayChip[] = [];

    // Blocs with no formal requirement modeled -- unchanged from before.
    for (const bloc of blocAverages) {
      const blocCourses = blocsForBachelor[bloc.blocName] ?? [];
      const signature = [...blocCourses].sort().join('|');
      if (requirementCourseSignatures.has(signature)) continue; // shown via the loop below instead
      result.push({
        key: bloc.blocName,
        label: formatBlocChip(bloc.blocName),
        valueText: bloc.average !== null ? `${bloc.average}` : '--',
        valueBadgeClass:
          bloc.average !== null ? gradeTierBadgeClass(bloc.average) : 'text-bg-secondary',
        passed: false,
        tooltip: `${bloc.totalCredits} ECTS`,
      });
    }

    // Formal requirements (blocks and groups) -- same chip shape, plus a
    // checkmark once actually passed. Skipped entirely until at least one
    // of their courses has been added -- same as how an empty bloc isn't
    // shown above.
    for (const status of requirementStatuses) {
      if (status.kind === 'block') {
        if (status.totalCredits === 0) continue; // no courses of this block added yet
        const tooltip =
          status.missingCourses.length > 0
            ? `${status.totalCredits} ECTS · ${t('blocPanel.missing')} ${status.missingCourses.join(', ')}`
            : `${status.totalCredits} ECTS`;
        result.push({
          key: status.name,
          label: status.name,
          valueText: status.average !== null ? `${status.average}` : '--',
          valueBadgeClass:
            status.average !== null ? gradeTierBadgeClass(status.average) : 'text-bg-secondary',
          passed: status.passed,
          tooltip,
        });
      } else {
        if (!status.hasAvailableSemester) continue; // no semester offering this group's courses added yet
        result.push({
          key: status.name,
          label: status.name,
          valueText: `${status.earnedCredits}/${status.requiredCredits} ECTS`,
          valueBadgeClass: status.passed ? 'text-bg-success' : 'text-bg-secondary',
          passed: status.passed,
          tooltip: `${status.earnedCredits} of ${status.requiredCredits} ECTS acquired`,
        });
      }
    }

    return result;
  }, [bachelor, semesterEntries, t]);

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
