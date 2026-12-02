/** Met en minuscules, retire les accents et les espaces superflus (recherche insensible aux accents). */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Transforme un libellé en identifiant d'URL : « Épices & aromates » devient « epices-aromates ». */
export function slugify(value: string): string {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
