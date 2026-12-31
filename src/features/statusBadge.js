/**
 * Maps portfolio/lab/timeline statuses to their semantic CSS badge classes.
 */
export function getStatusBadgeClass(status) {
  switch (status) {
    case 'completed':
      return 'status-badge status-badge--completed';
    case 'in-progress':
      return 'status-badge status-badge--in-progress';
    case 'unverified':
      return 'status-badge status-badge--unverified';
    default:
      return 'status-badge status-badge--planned';
  }
}
