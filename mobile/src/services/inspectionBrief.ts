import type { Translate } from '../i18n';

/** Every step the server can write in its fixed guidance (backend/inspection_rules.json and inspection_guidance.py). */
export const guidanceSteps: ReadonlySet<string> = new Set([
  'Check vegetated edges of the recorded nearby path.',
  'Inspect vegetation around the reported plant.',
  'Inspect vegetation around the reported plant, including vegetated edges of any nearby paths.',
  'Inspect the ground around the tree for seedlings where ripe or opened pods are recorded.',
  'Inspect around the reported tree for additional plants; ripe pods were not observed.',
  'Check for ripe or opened pods and inspect the ground around the tree for seedlings.',
  'Inspect the treated location for reshooting stems and root suckers.',
  'Inspect around the reported plant for additional plants; previous cutting was not recorded.',
  'Check for signs of previous cutting. Where cut stems or stumps are present, inspect for reshooting stems and root suckers.',
  'Inspect the affected vegetation patch for remaining stem pieces and rooted nodes.',
  'Inspect the surrounding creeping stems for rooted nodes.',
  'Inspect surrounding creeping stems for rooted nodes. Where cutting has occurred, check for remaining stem pieces.',
  'Inspect vegetation around the visible patch for additional shoots.',
  'Look for additional seedlings in surrounding vegetation.',
  'Check surrounding ground for additional plants of the confirmed species.',
  'Photograph and pin additional plants found. Record none found if the inspection finds no additional plants.',
  'No reviewed inspection rule is available for this species. Obtain ecology guidance.',
]);

/** The server's fixed guidance is shown in the chosen language. A brief written by AI or by Management stays as written. */
export function briefText(brief: string, t: Translate): string {
  const [head, ...lines] = brief.split('\n');
  if (!/^Inspection at .+ — .+\.$/.test(head) || !lines.length) return brief;
  const steps = lines.map((line, index) => line.startsWith(`${index + 1}. `) ? line.slice(`${index + 1}. `.length) : '');
  if (!steps.every(step => guidanceSteps.has(step))) return brief;
  return [t(head), ...steps.map((step, index) => `${index + 1}. ${t(step)}`)].join('\n');
}
