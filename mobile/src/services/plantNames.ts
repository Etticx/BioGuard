import type { Language } from '../i18n/translate';

/** Malay names for the nine species the AI knows, by scientific name. */
export const malayNames: Record<string, string> = {
  'Mimosa pudica': 'Semalu',
  'Leucaena leucocephala': 'Petai belalang',
  'Psidium guajava': 'Jambu batu',
  'Commelina diffusa': 'Rumput aur',
  'Imperata cylindrica': 'Lalang',
  'Muntingia calabura': 'Kerukup siam',
  'Cleome rutidosperma': 'Maman ungu',
  'Ficus microcarpa': 'Jejawi',
  'Macaranga tanarius': 'Mahang',
};

/** The plant's name in the chosen language, falling back to the name the server sent. */
export function plantName(plant: { common_name: string; predicted_species?: string }, language: Language): string {
  return (language === 'ms' && malayNames[plant.predicted_species ?? '']) || plant.common_name;
}
