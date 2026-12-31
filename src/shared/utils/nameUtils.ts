/**
 * First name to show: first word of the full name, else the local part of the email.
 * @returns an empty string when neither is known.
 */
export const getFirstName = (fullName?: string | null, email?: string | null): string => {
  const first = fullName?.trim().split(/\s+/)[0];
  if (first) return first;
  const local = email?.split('@')[0]?.trim();
  return local || '';
};
