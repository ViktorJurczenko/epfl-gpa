// EPFL grades run 1.0-6.0 with 4.0 as the pass mark. Mapping a grade to a
// Bootstrap contextual color lets the stepper value and the semester/overall
// average badges all signal quality at a glance, without the viewer having
// to read and interpret the number first.
export type GradeTier = 'danger' | 'warning' | 'success';

export function gradeTier(grade: number): GradeTier {
  if (grade < 4) return 'danger';
  if (grade < 5) return 'warning';
  return 'success';
}
