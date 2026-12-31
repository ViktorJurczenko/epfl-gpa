import { useTranslation } from '../../i18n/i18n';

interface NewScenarioButtonsProps {
  /** Whether there's a current calculation to duplicate (a Bachelor picked
   * and at least one semester added). The button stays visible but disabled
   * when false, rather than being hidden, so it's discoverable either way. */
  canDuplicate: boolean;
  onCreateBlank: () => void;
  onDuplicateCurrent: () => void;
}

// Two solid, always-visible actions at the bottom of the saved-scenarios
// list: "Blank scenario" and "Duplicate current calculation". Replaces a
// single dashed placeholder-style button -- that read as an empty-state
// drop zone rather than a real action, and sat visually apart from the
// real scenario rows above it. Unlike the top-bar NewScenarioMenu (a
// compact pill that has to roll down a panel to fit both choices), there's
// a full card width to work with here, so both options get their own
// clearly-labeled, equally-weighted button with no extra click needed to
// reveal them.
function NewScenarioButtons({
  canDuplicate,
  onCreateBlank,
  onDuplicateCurrent,
}: NewScenarioButtonsProps) {
  const { t } = useTranslation();

  return (
    <div className="d-flex gap-2">
      <button
        type="button"
        className="btn btn-secondary flex-fill"
        style={{ fontSize: '13px', fontWeight: 500 }}
        onClick={onCreateBlank}
      >
        + {t('app.newScenarioBlank')}
      </button>
      <button
        type="button"
        className="btn btn-secondary flex-fill"
        style={{ fontSize: '13px', fontWeight: 500 }}
        disabled={!canDuplicate}
        title={canDuplicate ? undefined : t('app.newScenarioDuplicateDisabled')}
        onClick={onDuplicateCurrent}
      >
        + {t('app.newScenarioDuplicate')}
      </button>
    </div>
  );
}

export default NewScenarioButtons;
