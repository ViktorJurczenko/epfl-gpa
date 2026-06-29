// EPFL grades run 1.0-6.0 with 4.0 as the pass mark. Mapping a grade to a
// Bootstrap contextual color lets the stepper value and the semester/overall
// average badges all signal quality at a glance, without the viewer having
// to read and interpret the number first. Passing-but-unremarkable grades
// (4.0-4.75) are deliberately left uncolored ("plain") rather than warning
// yellow — yellow reads as "needs attention", which isn't true of a pass.
export type GradeTier = 'danger' | 'plain' | 'success';

export function gradeTier(grade: number): GradeTier {
  if (grade < 4) return 'danger';
  if (grade < 5) return 'plain';
  return 'success';
}

// Bootstrap text-color utility for a tier, used on plain text (e.g. the
// stepper value). The plain tier maps to '' so the text just inherits the
// surrounding default color instead of getting a contextual class.
export function gradeTierTextClass(grade: number): string {
  const tier = gradeTier(grade);
  return tier === 'plain' ? '' : `text-${tier}`;
}

// Bootstrap text-bg-* badge utility for a tier. The plain tier falls back to
// a neutral gray badge instead of a contextual color.
export function gradeTierBadgeClass(grade: number): string {
  const tier = gradeTier(grade);
  return tier === 'plain' ? 'text-bg-secondary' : `text-bg-${tier}`;
}
