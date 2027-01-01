import { useMemo, useState } from 'react';
import AutoCompleteField from '../../components/ui/fields/AutoCompleteField';
import SemesterAdder from './SemesterAdder';
import SemesterCard from './SemesterCard';
import Button from '../../components/ui/buttons/Button';
import SummaryBar from './SummaryBar';
import ConfirmModal from '../../components/ui/modals/ConfirmModal';
import BlocPanel from './BlocPanel';
import { getProgram, programNames } from '../../catalog/programs';
import { CalendarIcon } from '../../components/ui/icons/Icons';
import { computeAverageForCourses, computeCycleCredits } from '../../domain/gradeMath';
import { addSemester } from '../../domain/semesterEntries';
import { useTranslation } from '../../i18n/i18n';
import type { SemesterEntry } from '../../domain/types';

interface CalculatorProps {
  selectedBachelor: string;
  setSelectedBachelor: (bachelor: string) => void;
  semesterEntries: SemesterEntry[];
  setSemesterEntries: (entries: SemesterEntry[]) => void;
}

// The full Bachelor-picker + semester-grid + summary calculator. Controlled
// entirely via props so App.tsx can point it at either the main calculation
// state or a scenario draft's state -- this component has no idea which one
// it's editing, which is what lets the same UI serve both.
function Calculator({
  selectedBachelor,
  setSelectedBachelor,
  semesterEntries,
  setSemesterEntries,
}: CalculatorProps) {
  const { t } = useTranslation();
  const program = getProgram(selectedBachelor);
  const { semesters, requiredCredits } = program.structure;
  // When false (default), show the compact "Program: X [Change]" row if a
  // bachelor is already selected. When true, expand the full search picker.
  const [changingBachelor, setChangingBachelor] = useState(false);
  // A program picked while semesters exist, waiting for the user to confirm
  // that switching may wipe them.
  const [pendingBachelor, setPendingBachelor] = useState<string | null>(null);

  // Derived from semesterEntries instead of tracked as its own state, so
  // every edit only has to update semesterEntries -- this always
  // stays correct automatically, with no separate "remember to resync" step.
  const weightedAverage = useMemo(
    () => computeAverageForCourses(semesterEntries.flatMap((entry) => entry.courses)),
    [semesterEntries],
  );

  // Credits validated so far toward each cycle's pass threshold (60 for
  // propedeutic, 120 for the Bachelor cycle), shown in the summary bar.
  const cycleCredits = useMemo(
    () => computeCycleCredits(getProgram(selectedBachelor), semesterEntries),
    [selectedBachelor, semesterEntries],
  );

  // Select a Bachelor. Switching to a different Bachelor clears every
  // semester added so far -- mixing semesters from two programs doesn't
  // make sense, so changing program starts fresh. For signed-in users the
  // sync then deletes those rows, so ask first when there is something to lose.
  const applySelectBachelor = (bachelor: string) => {
    if (bachelor !== selectedBachelor) {
      setSemesterEntries([]);
    }
    setSelectedBachelor(bachelor);
    setChangingBachelor(false); // Collapse the picker once a choice is made
  };

  const handleSelectBachelor = (bachelor: string) => {
    if (bachelor !== selectedBachelor && semesterEntries.length > 0) {
      setPendingBachelor(bachelor);
      return;
    }
    applySelectBachelor(bachelor);
  };

  // Display order only: group entries by Bachelor (master list order) and
  // then by semester (BA1 -> BA6), so the list stays consistently aligned
  // even if a semester is removed and later added back.
  const sortedSemesterEntries = [...semesterEntries].sort((a, b) => {
    const bachelorDiff = programNames.indexOf(a.bachelor) - programNames.indexOf(b.bachelor);
    if (bachelorDiff !== 0) return bachelorDiff;
    return semesters.indexOf(a.semester) - semesters.indexOf(b.semester);
  });

  return (
    <>
      {pendingBachelor !== null && (
        <ConfirmModal
          title={t('calc.confirmChangeTitle')}
          message={t('calc.confirmChangeMessage', {
            count: semesterEntries.length,
            current: selectedBachelor,
            next: pendingBachelor,
          })}
          confirmLabel={t('calc.confirmChangeConfirm')}
          cancelLabel={t('calc.cancel')}
          onConfirm={() => {
            applySelectBachelor(pendingBachelor);
            setPendingBachelor(null);
          }}
          onCancel={() => {
            setPendingBachelor(null);
            setChangingBachelor(false);
          }}
        />
      )}
      <SummaryBar
        semesterCount={semesterEntries.length}
        cycleCredits={cycleCredits}
        requiredCredits={requiredCredits}
        average={weightedAverage}
      />

      {/* Setup: pick a Bachelor, then add its semesters. */}
      <div className="card mb-4">
        <div className="card-body">
          {/* Bachelor selection -- collapsed once a program is chosen. */}
          {selectedBachelor && !changingBachelor ? (
            // Compact mode: show the chosen program with a "Change" escape hatch.
            <div className="d-flex align-items-center justify-content-between">
              <div>
                <span className="text-secondary small">{t('calc.bachelorProgram')} </span>
                <strong>{selectedBachelor}</strong>
              </div>
              <Button
                variant="link"
                className="p-0"
                style={{ fontSize: '0.875rem' }}
                onClick={() => setChangingBachelor(true)}
              >
                {t('calc.change')}
              </Button>
            </div>
          ) : (
            // Full picker: shown when no program is selected yet, or when
            // the user clicks "Change" to switch to a different one.
            <>
              <h3 className="h5">{t('calc.selectBachelor')}</h3>
              <AutoCompleteField
                items={programNames}
                getLabel={(b) => b}
                placeholder={t('calc.searchBachelorPlaceholder')}
                onSelect={handleSelectBachelor}
              />
              {selectedBachelor && (
                <p className="mt-2 mb-0">
                  {t('calc.selected')} <strong>{selectedBachelor}</strong>
                  <Button
                    variant="link"
                    className="ms-2 p-0"
                    style={{ fontSize: '0.875rem' }}
                    onClick={() => setChangingBachelor(false)}
                  >
                    {t('calc.cancel')}
                  </Button>
                </p>
              )}
            </>
          )}

          <hr />

          <h3 className="h5">{t('calc.selectSemester')}</h3>
          {selectedBachelor ? (
            <SemesterAdder
              semesters={semesters}
              addedSemesters={semesterEntries
                .filter((entry) => entry.bachelor === selectedBachelor)
                .map((entry) => entry.semester)}
              onAdd={(semester) =>
                setSemesterEntries(addSemester(semesterEntries, program, semester))
              }
            />
          ) : (
            <p className="text-muted mb-0">{t('calc.selectBachelorFirst')}</p>
          )}
        </div>
      </div>

      {/* Bloc averages panel — also folds in each bloc's formal pass/fail
          status where the program has one modeled (RequirementsDatabase.ts).
          Only visible once semesters with blocs/requirements are added. */}
      {selectedBachelor && semesterEntries.length > 0 && (
        <BlocPanel program={program} semesterEntries={semesterEntries} />
      )}

      {/* Semester Entries with Courses and Grades. */}
      <div className="mb-4">
        <h3 className="h5 mb-3">{t('calc.addedSemestersTitle')}</h3>
        {semesterEntries.length === 0 ? (
          <div
            className="text-center py-5 text-secondary"
            style={{ border: '1.5px dashed var(--app-input-border)', borderRadius: '0.75rem' }}
          >
            <CalendarIcon size={28} />
            <p className="mb-0 mt-2">{t('calc.noSemestersTitle')}</p>
            <p className="small mb-0">{t('calc.noSemestersSubtitle')}</p>
          </div>
        ) : (
          <div className="row g-3">
            {sortedSemesterEntries.map((entry) => (
              <div key={`${entry.bachelor}-${entry.semester}`} className="col-lg-6">
                <SemesterCard
                  entry={entry}
                  semesterEntries={semesterEntries}
                  setSemesterEntries={setSemesterEntries}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export default Calculator;
