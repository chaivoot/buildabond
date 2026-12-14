/** URL part from free text: lowercase a-z, 0-9 and dashes ("Flirt Pole 101!" → "flirt-pole-101"). Thai is dropped. */
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '');
