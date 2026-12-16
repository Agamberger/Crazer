/**
 * « name · address » of a place. The address alone when it already starts with the name, as its whole first part (an
 * address saved under its street line: « 12 Rue de la Paix » → « 12 Rue de la Paix, 75002 Paris »).
 *
 * @param name - name of the place
 * @param address - address of the place, if known
 * @returns the label, without the address when there is none
 */
export function placeLabel(name: string, address: string | null | undefined): string {
  const trimmedAddress = address?.trim();
  if (!trimmedAddress) return name;
  const lowerAddress = trimmedAddress.toLowerCase();
  const lowerName = name.trim().toLowerCase();
  // « Bar » must not hide behind « Barbès » or « Bar du port »: the name has to be the whole
  // first part of the address (followed by a comma, or nothing).
  const startsWithName =
    lowerAddress.startsWith(lowerName) &&
    /^(?:$|\s*[,;])/.test(lowerAddress.slice(lowerName.length));
  return startsWithName ? trimmedAddress : `${name} · ${trimmedAddress}`;
}
