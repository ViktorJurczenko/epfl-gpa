import '../styles/gradeTier.css';

// EPFL grades run 1.0-6.0 with 4.0 as the pass mark. Mapping a grade to a
// Bootstrap contextual color lets the stepper value and the semester/overall
// average badges all signal quality at a glance, without the viewer having
// to read and interpret the number first. Passing-but-unremarkable grades
// (4.0-4.75) are deliberately left uncolored ("plain") rather than warning
// yellow — yellow reads as "needs attention", which isn't true of a pass.
// Below 3.0 ("critical") gets a darker red than a regular fail, and a
// perfect 6.0 ("primary") gets its own blue to stand out from an ordinary pass.
export type GradeTier = 'critical' | 'danger' | 'plain' | 'success' | 'primary';

// Each limit is 0.005 lower than the grade it stands for, because EPFL rounds
// averages to the hundredth: 3.995 counts as 4.00, so it isn't a fail colour.
// Course grades have two decimals, so this never changes their colour.
export function gradeTier(grade: number): GradeTier {
  if (grade < 2.995) return 'critical';
  if (grade < 3.995) return 'danger';
  if (grade < 4.995) return 'plain';
  if (grade < 5.995) return 'success';
  return 'primary';
}

// Bootstrap text-color utility for a tier, used on plain text (e.g. the
// stepper value). The plain tier maps to '' so the text just inherits the
// surrounding default color instead of getting a contextual class. The
// critical tier uses Bootstrap's "emphasis" shade, a darker red than
// text-danger, instead of a one-off hardcoded color.
export function gradeTierTextClass(grade: number): string {
  const tier = gradeTier(grade);
  if (tier === 'plain') return '';
  if (tier === 'critical') return 'text-danger-emphasis';
  return `text-${tier}`;
}

// Bootstrap text-bg-* badge utility for a tier. The plain tier falls back to
// a neutral gray badge. Bootstrap ships no solid badge for the "emphasis"
// shades, so the critical tier uses a small custom class (text-bg-critical,
// defined in gradeTier.css) built on the same emphasis color variable used
// above, instead of a one-off hardcoded color.
export function gradeTierBadgeClass(grade: number): string {
  const tier = gradeTier(grade);
  if (tier === 'plain') return 'text-bg-secondary';
  if (tier === 'critical') return 'text-bg-critical';
  return `text-bg-${tier}`;
}
