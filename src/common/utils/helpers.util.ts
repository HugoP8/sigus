export function getInitials(fullName: string): string {
  return fullName
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

export function generateUsername(fullName: string, ci: string): string {
  const parts = fullName.toLowerCase().split(' ').filter(Boolean);
  if (parts.length >= 2) {
    return parts[0].charAt(0) + parts[parts.length - 1] + ci.slice(-3);
  }
  return parts[0] + ci.slice(-3);
}

export function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}
