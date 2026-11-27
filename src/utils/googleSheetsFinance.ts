import { FinanceAccount, FinanceDebt, FinanceMovement } from '../types/balance';

export class SheetsAuthExpiredError extends Error {
  constructor(message = 'Tu sesión de Google Sheets expiró. Vuelve a conectar tu cuenta.') {
    super(message);
    this.name = 'SheetsAuthExpiredError';
  }
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  sheetNames: string[];
}

export interface PullDatabaseResult {
  movements: FinanceMovement[];
  isEmptyTab: boolean;
  rawRowCount: number;
}

export const DATABASE_HEADERS = [
  'ID',
  'Fecha',
  'Descripción',
  'Tipo',
  'Monto',
  'Categoría',
  'Medio de pago',
  'Espacio',
] as const;

export const ACCOUNTS_HEADERS = [
  'ID',
  'Cuenta',
  'Tipo',
  'Saldo actual',
  'Ahorro / Inicio semana',
] as const;

export const DEBTS_HEADERS = [
  'ID',
  'Deuda',
  'Saldo pendiente',
  'Cuota mensual',
  'Día de pago',
  'Espacio',
] as const;

export function quoteSheetName(sheetName: string): string {
  return `'${sheetName.replace(/'/g, "''")}'`;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function parseSmartNumber(raw: string, allowZero = false): number | null {
  if (!raw) return null;
  let cleaned = raw.trim();
  if (!cleaned) return null;

  const isNegativeParen = /^\(.*\)$/.test(cleaned);
  cleaned = cleaned.replace(/[()]/g, '');

  const hasLeadingMinus = /^\s*-/.test(cleaned);
  cleaned = cleaned
    .replace(/\b(cop|usd|eur|pesos)\b/gi, '')
    .replace(/[$€£\s+]/g, '')
    .replace(/^-/, '');

  if (!cleaned || !/\d/.test(cleaned)) return null;
  if (/[/:]/.test(cleaned) || /^\d{4}-\d{1,2}-\d{1,2}$/.test(raw.trim())) {
    return null;
  }
  if (/[a-zA-Z]/.test(cleaned)) return null;

  const dotCount = (cleaned.match(/\./g) ?? []).length;
  const commaCount = (cleaned.match(/,/g) ?? []).length;

  let normalized = cleaned;

  if (dotCount > 0 && commaCount > 0) {
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    if (lastComma > lastDot) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (dotCount > 0) {
    const parts = cleaned.split('.');
    const looksLikeThousands =
      dotCount > 1 || (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3);
    normalized = looksLikeThousands ? cleaned.replace(/\./g, '') : cleaned;
  } else if (commaCount > 0) {
    const parts = cleaned.split(',');
    const looksLikeThousands =
      commaCount > 1 || (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3);
    normalized = looksLikeThousands ? cleaned.replace(/,/g, '') : cleaned.replace(',', '.');
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  if (!allowZero && parsed === 0) return null;

  const signed = isNegativeParen || hasLeadingMinus ? -Math.abs(parsed) : parsed;
  return Math.round(signed);
}

export function movementFingerprint(
  m: Pick<FinanceMovement, 'concept' | 'amount' | 'type'>
): string {
  const cleanConcept = normalizeText(m.concept).replace(/[^a-z0-9]/g, '');
  return `${cleanConcept}|${Math.round(Math.abs(m.amount))}|${m.type}`;
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (response.status === 401) {
    throw new SheetsAuthExpiredError();
  }

  if (!response.ok) {
    let detail = '';
    try {
      const errBody = await response.json();
      detail = errBody?.error?.message ?? '';
    } catch {
      detail = response.statusText;
    }

    if (response.status === 403) {
      throw new Error(
        detail ||
          'No tienes permiso sobre esta hoja. Verifica que esté compartida con tu cuenta de Google.'
      );
    }
    if (response.status === 404) {
      throw new Error(
        'No se encontró la hoja de cálculo. Revisa que el enlace o ID sea correcto.'
      );
    }
    throw new Error(detail || `Error de Google Sheets (${response.status}).`);
  }

  return (await response.json()) as T;
}

export async function fetchSpreadsheetMetadata(
  spreadsheetId: string,
  accessToken: string
): Promise<SpreadsheetMetadata> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=properties.title,sheets.properties.title`;

  const data = await sheetsFetch<{
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  }>(url, accessToken);

  const sheetNames =
    data.sheets
      ?.map((s) => s.properties?.title)
      .filter((name): name is string => Boolean(name)) ?? [];

  if (sheetNames.length === 0) {
    throw new Error('La hoja de cálculo no tiene pestañas visibles.');
  }

  return {
    spreadsheetId,
    title: data.properties?.title?.trim() || 'Hoja de Finanzas',
    sheetNames,
  };
}

/**
 * Creates a brand-new Google Sheet formatted as the BALANCE OS Finance Database
 * with 3 structured tabs: Finanzas, Cuentas, and Deudas.
 */
export async function createFinanceDatabaseSpreadsheet(
  accessToken: string,
  title = 'BALANCE OS · Base de Finanzas',
  initialMovements: FinanceMovement[] = [],
  initialAccounts: FinanceAccount[] = [],
  initialDebts: FinanceDebt[] = []
): Promise<SpreadsheetMetadata> {
  const created = await sheetsFetch<{
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: [
        { properties: { title: 'Finanzas', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'Cuentas', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'Deudas', gridProperties: { frozenRowCount: 1 } } },
      ],
    }),
  });

  const sheetNames =
    created.sheets
      ?.map((s) => s.properties?.title)
      .filter((n): n is string => Boolean(n)) ?? ['Finanzas', 'Cuentas', 'Deudas'];

  const meta: SpreadsheetMetadata = {
    spreadsheetId: created.spreadsheetId,
    title: created.properties?.title || title,
    sheetNames,
  };

  await pushMovementsToSheetDatabase(meta.spreadsheetId, 'Finanzas', accessToken, initialMovements);
  await pushAccountsToSheet(meta.spreadsheetId, 'Cuentas', accessToken, initialAccounts);
  await pushDebtsToSheet(meta.spreadsheetId, 'Deudas', accessToken, initialDebts);

  return meta;
}

export async function pullMovementsFromSheetDatabase(
  spreadsheetId: string,
  sheetName: string,
  accessToken: string
): Promise<PullDatabaseResult> {
  const range = `${quoteSheetName(sheetName)}!A1:M1000`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`;

  const data = await sheetsFetch<{ values?: string[][] }>(url, accessToken);
  const rows = data.values ?? [];

  const nonEmptyRows = rows.filter((r) => r.some((cell) => cell && cell.trim()));
  if (nonEmptyRows.length === 0) {
    return { movements: [], isEmptyTab: true, rawRowCount: 0 };
  }

  const headerRow = rows[0] ?? [];
  const normHeaders = headerRow.map((h) => normalizeText(h ?? ''));

  const findCol = (keywords: string[]): number => {
    for (const kw of keywords) {
      const exact = normHeaders.findIndex((h) => h === kw);
      if (exact !== -1) return exact;
    }
    for (const kw of keywords) {
      const partial = normHeaders.findIndex((h) => h.includes(kw));
      if (partial !== -1) return partial;
    }
    return -1;
  };

  const idCol = findCol(['id']);
  const dateCol = findCol(['fecha', 'date', 'dia']);
  const conceptCol = findCol(['descripcion', 'concepto', 'detalle', 'movimiento', 'nombre']);
  const typeCol = findCol(['tipo', 'flujo', 'naturaleza']);
  const amountCol = findCol(['monto', 'valor', 'importe', 'total', 'precio', 'pago hecho', 'cantidad']);
  const categoryCol = findCol(['categoria', 'rubro', 'grupo']);
  const paymentMethodCol = findCol([
    'medio de pago',
    'medio',
    'metodo de pago',
    'metodo',
    'cuenta',
    'pago con',
    'banco',
  ]);
  const spaceCol = findCol(['espacio', 'proyecto', 'area']);

  const hasRecognizedHeader = conceptCol !== -1 || amountCol !== -1 || idCol !== -1;
  const startIndex = hasRecognizedHeader ? 1 : 0;

  const cId = idCol !== -1 ? idCol : 0;
  const cDate = dateCol !== -1 ? dateCol : 1;
  const cConcept = conceptCol !== -1 ? conceptCol : 2;
  const cType = typeCol !== -1 ? typeCol : 3;
  const cAmount = amountCol !== -1 ? amountCol : 4;
  const cCategory = categoryCol !== -1 ? categoryCol : 5;
  const cMethod = paymentMethodCol !== -1 ? paymentMethodCol : 6;
  const cSpace = spaceCol !== -1 ? spaceCol : 7;

  const movements: FinanceMovement[] = [];

  for (let i = startIndex; i < rows.length; i++) {
    const row = rows[i] ?? [];
    if (!row.some((c) => c && c.trim())) continue;

    const rawConcept = (row[cConcept] ?? '').trim();
    const rawAmount = parseSmartNumber(row[cAmount] ?? '');

    if (!rawConcept && rawAmount === null) continue;
    if (rawAmount === null) continue;

    const rawType = normalizeText(row[cType] ?? '');
    let type: 'ingreso' | 'gasto' = 'gasto';
    if (/(ingreso|entrada|venta|abono|cobro|\+)/.test(rawType)) {
      type = 'ingreso';
    } else if (/(gasto|egreso|salida|compra|pago|-)/.test(rawType)) {
      type = 'gasto';
    } else if (rawAmount < 0) {
      type = 'gasto';
    }

    const rawId = (idCol !== -1 ? row[cId] : '').trim();
    const rawDate = (row[cDate] ?? '').trim();
    const rawCategory = (row[cCategory] ?? '').trim();
    const rawMethod = (
      paymentMethodCol !== -1 || hasRecognizedHeader ? row[cMethod] ?? '' : ''
    ).trim();
    const rawSpace = (spaceCol !== -1 || hasRecognizedHeader ? row[cSpace] ?? '' : '').trim();

    movements.push({
      id: rawId || `fm-sh-${i + 1}-${Math.abs(rawAmount)}`,
      date: rawDate || 'Hoy',
      concept: rawConcept || rawCategory || 'Movimiento',
      type,
      amount: Math.abs(rawAmount),
      category: rawCategory || (type === 'ingreso' ? 'Ingresos' : 'Mercado y alimentación'),
      paymentMethod: rawMethod || 'Sin definir',
      spaceName: rawSpace || 'Finanzas',
    });
  }

  return {
    movements,
    isEmptyTab: false,
    rawRowCount: Math.max(0, nonEmptyRows.length - (hasRecognizedHeader ? 1 : 0)),
  };
}

export async function pushMovementsToSheetDatabase(
  spreadsheetId: string,
  sheetName: string,
  accessToken: string,
  movements: FinanceMovement[]
): Promise<void> {
  const clearRange = `${quoteSheetName(sheetName)}!A1:H1000`;
  const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(clearRange)}:clear`;

  await sheetsFetch(clearUrl, accessToken, { method: 'POST' });

  const todayFallback = new Date().toLocaleDateString('es-CO', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const rows: Array<Array<string | number>> = [
    [...DATABASE_HEADERS],
    ...movements.map((m) => [
      m.id,
      m.date === 'Hoy' ? todayFallback : m.date,
      m.concept,
      m.type === 'ingreso' ? 'Ingreso' : 'Gasto',
      Math.round(Math.abs(m.amount)),
      m.category,
      m.paymentMethod || 'Sin definir',
      m.spaceName || 'Finanzas',
    ]),
  ];

  const writeRange = `${quoteSheetName(sheetName)}!A1:H${rows.length}`;
  const writeUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`;

  await sheetsFetch(writeUrl, accessToken, {
    method: 'PUT',
    body: JSON.stringify({ values: rows }),
  });
}

export async function pullAccountsFromSheet(
  spreadsheetId: string,
  sheetName: string,
  accessToken: string
): Promise<FinanceAccount[] | null> {
  const range = `${quoteSheetName(sheetName)}!A1:F200`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`;

  const data = await sheetsFetch<{ values?: string[][] }>(url, accessToken);
  const rows = data.values ?? [];
  if (rows.length <= 1) return null;

  const accounts: FinanceAccount[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i] ?? [];
    const name = (r[1] ?? '').trim();
    if (!name) continue;
    const rawKind = normalizeText(r[2] ?? '');
    const kind: FinanceAccount['kind'] =
      rawKind === 'billetera' || rawKind === 'efectivo' || rawKind === 'ahorro'
        ? rawKind
        : 'banco';

    accounts.push({
      id: (r[0] ?? '').trim() || `acc-sh-${i}`,
      name,
      kind,
      balance: parseSmartNumber(r[3] ?? '', true) ?? 0,
      savingsStart: parseSmartNumber(r[4] ?? '', true) ?? 0,
    });
  }
  return accounts.length > 0 ? accounts : null;
}

export async function pushAccountsToSheet(
  spreadsheetId: string,
  sheetName: string,
  accessToken: string,
  accounts: FinanceAccount[]
): Promise<void> {
  const clearRange = `${quoteSheetName(sheetName)}!A1:E200`;
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(clearRange)}:clear`,
    accessToken,
    { method: 'POST' }
  );

  const rows: Array<Array<string | number>> = [
    [...ACCOUNTS_HEADERS],
    ...accounts.map((a) => [
      a.id,
      a.name,
      a.kind,
      Math.round(a.balance),
      Math.round(a.savingsStart),
    ]),
  ];

  const writeRange = `${quoteSheetName(sheetName)}!A1:E${rows.length}`;
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`,
    accessToken,
    { method: 'PUT', body: JSON.stringify({ values: rows }) }
  );
}

export async function pullDebtsFromSheet(
  spreadsheetId: string,
  sheetName: string,
  accessToken: string
): Promise<FinanceDebt[] | null> {
  const range = `${quoteSheetName(sheetName)}!A1:G200`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`;

  const data = await sheetsFetch<{ values?: string[][] }>(url, accessToken);
  const rows = data.values ?? [];
  if (rows.length <= 1) return null;

  const debts: FinanceDebt[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i] ?? [];
    const name = (r[1] ?? '').trim();
    if (!name) continue;
    debts.push({
      id: (r[0] ?? '').trim() || `debt-sh-${i}`,
      name,
      totalOwed: Math.abs(parseSmartNumber(r[2] ?? '', true) ?? 0),
      monthlyPayment: Math.abs(parseSmartNumber(r[3] ?? '', true) ?? 0),
      dueDay: (r[4] ?? '').trim(),
      linkedSpaceName: (r[5] ?? '').trim() || 'Finanzas',
    });
  }
  return debts.length > 0 ? debts : null;
}

export async function pushDebtsToSheet(
  spreadsheetId: string,
  sheetName: string,
  accessToken: string,
  debts: FinanceDebt[]
): Promise<void> {
  const clearRange = `${quoteSheetName(sheetName)}!A1:F200`;
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(clearRange)}:clear`,
    accessToken,
    { method: 'POST' }
  );

  const rows: Array<Array<string | number>> = [
    [...DEBTS_HEADERS],
    ...debts.map((d) => [
      d.id,
      d.name,
      Math.round(Math.abs(d.totalOwed)),
      Math.round(Math.abs(d.monthlyPayment)),
      d.dueDay || '',
      d.linkedSpaceName || 'Finanzas',
    ]),
  ];

  const writeRange = `${quoteSheetName(sheetName)}!A1:F${rows.length}`;
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`,
    accessToken,
    { method: 'PUT', body: JSON.stringify({ values: rows }) }
  );
}

/**
 * Reconcilia movimientos leídos desde Google Sheets contra el estado actual
 * (cuya fuente principal es Supabase), evitando duplicados por ID y por huella
 * (fecha + concepto + tipo + monto) y preservando trazabilidad de origen.
 */
export function reconcilePulledSheetMovements(
  currentMovements: FinanceMovement[],
  pulledMovements: FinanceMovement[]
): FinanceMovement[] {
  const byId = new Map(currentMovements.map((m) => [m.id, m]));
  const byFingerprint = new Map(
    currentMovements.map((m) => [movementFingerprint(m), m])
  );

  const seenIds = new Set<string>();
  const seenFingerprints = new Set<string>();
  const result: FinanceMovement[] = [];

  for (const incoming of pulledMovements) {
    const fp = movementFingerprint(incoming);
    if (seenIds.has(incoming.id) || seenFingerprints.has(fp)) {
      continue;
    }

    const existing = byId.get(incoming.id) ?? byFingerprint.get(fp);
    const resolvedId = existing ? existing.id : incoming.id;
    const reconciled: FinanceMovement = {
      ...incoming,
      id: resolvedId,
      origin: existing?.origin ?? incoming.origin ?? 'importado',
      createdAt: existing?.createdAt ?? incoming.createdAt ?? new Date().toISOString(),
    };

    seenIds.add(resolvedId);
    seenFingerprints.add(fp);
    result.push(reconciled);
  }

  return result;
}

/**
 * Combina movimientos de Google Sheets y de Balance OS / Supabase sin duplicados.
 */
export function mergeMovementsWithoutDuplicates(
  primaryMovements: FinanceMovement[],
  sheetMovements: FinanceMovement[]
): FinanceMovement[] {
  const seenIds = new Set<string>();
  const seenFingerprints = new Set<string>();
  const merged: FinanceMovement[] = [];

  for (const mov of primaryMovements) {
    const fp = movementFingerprint(mov);
    if (seenIds.has(mov.id) || seenFingerprints.has(fp)) continue;
    seenIds.add(mov.id);
    seenFingerprints.add(fp);
    merged.push(mov);
  }

  for (const incoming of sheetMovements) {
    const fp = movementFingerprint(incoming);
    if (seenIds.has(incoming.id) || seenFingerprints.has(fp)) continue;
    seenIds.add(incoming.id);
    seenFingerprints.add(fp);
    merged.push({
      ...incoming,
      origin: incoming.origin ?? 'importado',
      createdAt: incoming.createdAt ?? new Date().toISOString(),
    });
  }

  return merged;
}

