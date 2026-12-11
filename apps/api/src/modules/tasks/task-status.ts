/**
 * Derives the initial status for a dated task using the user's calendar date.
 * Calendar dates are compared as YYYY-MM-DD strings, so no UTC/local conversion occurs here.
 */
export function inferInitialTaskStatus(
  startDate: string | null | undefined,
  dueDate: string | null | undefined,
  today: string,
): 'IN_PROGRESS' | 'TODO' {
  return startDate && dueDate && startDate <= today && today <= dueDate
    ? 'IN_PROGRESS'
    : 'TODO';
}
