/**
 * Map Test ID (e.g. SMOKE-00, WWWC-01) to backend study UUIDs used in E2E.
 * Keep in sync with the team study matrix / staging when tests reference DICOM.
 */

export type OwnedStudy = {
  studyId: string;
  description?: string;
};

/**
 * Add entries when a spec depends on a concrete study. Keys must match Test ID prefixes
 * or full IDs as agreed with the team.
 */
export const ownedStudies: Record<string, OwnedStudy> = {
  'SMOKE-00': {
    studyId: '00000000-0000-0000-0000-000000000000',
    description: 'Placeholder; replace with a real study UUID in playwright.env or here.',
  },
};
