import type { Page } from '@playwright/test';

/**
 * Navegación a entornos remotos (SPA, bundles grandes): el evento `load` tarda o no llega;
 * `domcontentloaded` evita que `page.goto` cuelgue en dev-land bajo carga.
 */
export const defaultGotoOptions = {
  waitUntil: 'domcontentloaded' as const,
  timeout: 60_000,
};

export async function gotoResilient(
  page: Page,
  url: string,
): ReturnType<Page['goto']> {
  return page.goto(url, defaultGotoOptions);
}
