/**
 * Heuristics for whether local E2E can run against a real app.
 * Placeholder values come from `playwright.env.dist.json` when `playwright.env.json` is missing.
 */

function isPlaceholderBaseUrl(url: string): boolean {
  const u = url.toLowerCase();
  return u === 'http://127.0.0.1:1' || u.includes('replace-with') || u.includes('example.com');
}

function isPlaceholderCredential(value: string | undefined): boolean {
  if (value === undefined || value === '') {
    return true;
  }
  return value.includes('replace-with');
}

export function isBaseUrlConfigured(): boolean {
  const url = process.env.PLAYWRIGHT_BASE_URL?.trim();
  if (!url) {
    return false;
  }
  return !isPlaceholderBaseUrl(url);
}

function hasValidE2ECredentials(): boolean {
  const email = process.env.E2E_USER_EMAIL?.trim();
  const password = process.env.E2E_USER_PASSWORD;
  if (isPlaceholderCredential(email) || isPlaceholderCredential(password)) {
    return false;
  }
  return !!(email && password);
}

export function isE2EUserConfigured(): boolean {
  if (!isBaseUrlConfigured()) {
    return false;
  }
  return hasValidE2ECredentials();
}

/** Origen de la app web (RIS/login/Management), p. ej. `https://pacs-apps-fda.example.com` */
export function isAppsBaseUrlConfigured(): boolean {
  const url = process.env.APPS_BASE_URL?.trim();
  if (!url) {
    return false;
  }
  return !isPlaceholderBaseUrl(url);
}

/**
 * E2E de Eden Management: requiere `APPS_BASE_URL` + credenciales (no depende de `PLAYWRIGHT_BASE_URL` del viewer PACS).
 */
export function isManagementE2EConfigured(): boolean {
  if (!isAppsBaseUrlConfigured()) {
    return false;
  }
  return hasValidE2ECredentials();
}

/** Sin barra final. */
export function getAppsOrigin(): string {
  const raw = process.env.APPS_BASE_URL?.trim() || '';
  return raw.replace(/\/$/, '');
}

/** Path under `baseURL` where the login UI is expected (override per app if needed). */
export function getLoginPath(): string {
  const p = process.env.E2E_LOGIN_PATH?.trim();
  if (p) {
    return p.startsWith('/') ? p : `/${p}`;
  }
  return '/login';
}

/** Ruta bajo `baseURL` hacia el listado de estudios, si hace falta abrirla tras el login. */
export function getOptionalStudyListPath(): string | undefined {
  const p = process.env.E2E_STUDY_LIST_PATH?.trim();
  if (!p) {
    return undefined;
  }
  return p.startsWith('/') ? p : `/${p}`;
}

/** Contenedor del listado identificado con `data-testid` (opcional, más estable que roles genéricos). */
export function getOptionalStudyListTestId(): string | undefined {
  const t = process.env.E2E_STUDY_LIST_TESTID?.trim();
  return t || undefined;
}

function getManagementPath(envKey: string, fallback: string): string {
  const p = process.env[envKey]?.trim();
  if (p) {
    return p.startsWith('/') ? p : `/${p}`;
  }
  return fallback;
}

export function getManagementStudyListPath(): string {
  return getManagementPath('E2E_MANAGEMENT_STUDY_LIST_PATH', '/management/home/study-list');
}

export function getManagementStudyOrdersPath(): string {
  return getManagementPath('E2E_MANAGEMENT_STUDY_ORDERS_PATH', '/management/home/study-order-list');
}

export function getManagementStudyCreatePath(): string {
  return getManagementPath('E2E_MANAGEMENT_STUDY_CREATE_PATH', '/management/home/study-create');
}

/** Flujo "Generate orders": primer paso datos de paciente (puede reenviar a …/patient-section). */
export function getManagementStudyOrderCreatePath(): string {
  return getManagementPath(
    'E2E_MANAGEMENT_STUDY_ORDER_CREATE_PATH',
    '/management/home/study-order-create/patient-section',
  );
}

export function getAppsAbsoluteUrl(path: string): string {
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${getAppsOrigin()}${p}`;
}
