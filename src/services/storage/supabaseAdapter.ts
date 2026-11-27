import { SupabaseClient } from '@supabase/supabase-js';
import {
  AccentTone,
  ActivityEntry,
  AiMemoryRecord,
  Commitment,
  CustomFinanceCategoryConfig,
  DailyIntention,
  DiaryEntry,
  EnergyState,
  EvolutionPoint,
  FinanceAccount,
  FinanceDebt,
  FinanceMovement,
  GoalPriority,
  GoalStatus,
  InitiativeSide,
  InteractionType,
  LibraryCategory,
  LibraryEntry,
  LifeSpace,
  MoodOption,
  PersonalGoal,
  RecordOrigin,
  RelationshipInteraction,
  RelationshipPerson,
  SheetsConnectionMetadata,
  SpaceIconName,
  SpaceRhythm,
  StoredConversationTurn,
  UserPreferences,
} from '../../types/balance';
import { formatCurrentDateMeta } from '../../utils/moodAnalytics';
import { getSupabaseClient } from '../supabaseClient';
import {
  createDefaultBalanceState,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_PRIVACY_PREFERENCES,
  STORAGE_SCHEMA_VERSION,
} from './localStorageAdapter';
import { BalanceDataState, EntityCountSummary } from './types';

// ============================================================================
// UTILIDADES DE SEGURIDAD, NORMALIZACIÓN Y DIFF GRANULAR
// ============================================================================

const VALID_ORIGINS: Set<RecordOrigin> = new Set([
  'manual',
  'conversacional',
  'ia',
  'importado',
]);

const VALID_TONES: Set<AccentTone> = new Set([
  'petrol',
  'sage',
  'lavender',
  'slate',
  'sand',
]);

const VALID_RHYTHMS: Set<SpaceRhythm> = new Set([
  'En foco',
  'En calma',
  'Activo',
  'En pausa consciente',
]);

function normalizeOrigin(origin?: string): RecordOrigin {
  if (origin && VALID_ORIGINS.has(origin as RecordOrigin)) {
    return origin as RecordOrigin;
  }
  return 'manual';
}

function normalizeTone(tone?: string): AccentTone {
  if (tone && VALID_TONES.has(tone as AccentTone)) {
    return tone as AccentTone;
  }
  return 'petrol';
}

function normalizeRhythm(rhythm?: string): SpaceRhythm {
  if (rhythm && VALID_RHYTHMS.has(rhythm as SpaceRhythm)) {
    return rhythm as SpaceRhythm;
  }
  return 'Activo';
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(val));
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function safeIsoDate(val?: string | null): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  return null;
}

function safeIsoTimestamp(val?: string | null): string {
  if (val) {
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  return new Date().toISOString();
}

function sanitizeSheetsConnection(
  conn: SheetsConnectionMetadata | null | undefined
): SheetsConnectionMetadata | null {
  if (!conn || !conn.spreadsheetId) return null;
  // Garantía estricta: solo metadatos ligeros, NUNCA tokens OAuth.
  return {
    spreadsheetId: String(conn.spreadsheetId),
    title: String(conn.title ?? ''),
    sheetName: String(conn.sheetName ?? 'Movimientos'),
    sheetNames: Array.isArray(conn.sheetNames) ? conn.sheetNames.map(String) : [],
    authorizedLiveSync: Boolean(conn.authorizedLiveSync),
    lastSyncedAt: conn.lastSyncedAt ? String(conn.lastSyncedAt) : undefined,
  };
}

/**
 * Deduplica un lote de filas por clave antes de hacer upsert en PostgreSQL
 * (PostgreSQL rechaza un INSERT ... ON CONFLICT DO UPDATE si la misma clave
 * aparece dos veces dentro de la misma sentencia).
 */
export function deduplicateRows<T extends Record<string, unknown>>(
  rows: T[],
  keyFn: (row: T) => string
): T[] {
  const map = new Map<string, T>();
  for (const row of rows) {
    map.set(keyFn(row), row);
  }
  return Array.from(map.values());
}

export interface CollectionDiffResult<T> {
  toUpsert: T[];
  toDeleteKeys: string[];
  changed: boolean;
}

/**
 * Calcula cambios granulares entre dos colecciones (inserts/updates y deletes).
 * Previene reescrituras innecesarias y evita duplicados.
 */
export function computeCollectionDiff<T>(
  prev: T[],
  next: T[],
  keyFn: (item: T) => string
): CollectionDiffResult<T> {
  const prevMap = new Map<string, { item: T; serialized: string }>();
  for (const item of prev) {
    const key = keyFn(item);
    prevMap.set(key, { item, serialized: JSON.stringify(item) });
  }

  const nextMap = new Map<string, { item: T; serialized: string }>();
  for (const item of next) {
    const key = keyFn(item);
    nextMap.set(key, { item, serialized: JSON.stringify(item) });
  }

  const toUpsert: T[] = [];
  for (const [key, entry] of nextMap.entries()) {
    const prevEntry = prevMap.get(key);
    if (!prevEntry || prevEntry.serialized !== entry.serialized) {
      toUpsert.push(entry.item);
    }
  }

  const toDeleteKeys: string[] = [];
  for (const key of prevMap.keys()) {
    if (!nextMap.has(key)) {
      toDeleteKeys.push(key);
    }
  }

  return {
    toUpsert,
    toDeleteKeys,
    changed: toUpsert.length > 0 || toDeleteKeys.length > 0,
  };
}

export function sanitizeSupabaseError(error: unknown, context?: string): string {
  const raw =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message?: unknown }).message ?? '')
      : error instanceof Error
      ? error.message
      : String(error ?? '');
  const lower = raw.toLowerCase();

  if (lower.includes('relation') && lower.includes('does not exist')) {
    return 'Las tablas de Balance OS aún no existen en Supabase. Ejecuta supabase/schema.sql en el SQL Editor.';
  }
  if (lower.includes('row-level security') || lower.includes('permission denied')) {
    return 'Acceso restringido por políticas RLS. Verifica que tu sesión esté activa.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Sin conexión con Supabase. Tus cambios siguen respaldados localmente.';
  }
  if (lower.includes('jwt expired') || lower.includes('invalid jwt')) {
    return 'Tu sesión de Supabase expiró. Vuelve a iniciar sesión para sincronizar.';
  }
  return context ? `${context}: ${raw || 'Error de sincronización'}` : raw || 'Error de sincronización';
}

// ============================================================================
// MAPPERS CANÓNICOS (18 TABLAS <-> BalanceDataState)
// ============================================================================

export function toDbUserProfile(userId: string, state: BalanceDataState) {
  const prefs = state.preferences;
  return {
    user_id: userId,
    name: prefs.name ?? '',
    email: prefs.email ?? '',
    city: prefs.city ?? 'Medellín, Colombia',
    role: prefs.role ?? '',
    personal_motto: prefs.personalMotto ?? '',
    currency: prefs.currency ?? 'COP',
    week_start: prefs.weekStart ?? 'Lunes',
    morning_check_in: Boolean(prefs.morningCheckIn),
    weekly_digest: Boolean(prefs.weeklyDigest),
    gentle_reminders: Boolean(prefs.gentleReminders),
    ai_tone: prefs.aiTone ?? 'Cercano y reflexivo',
    privacy: {
      ...DEFAULT_PRIVACY_PREFERENCES,
      ...(prefs.privacy ?? {}),
    },
    payment_methods: Array.isArray(state.paymentMethods)
      ? state.paymentMethods
      : [...DEFAULT_PAYMENT_METHODS],
    relationship_categories: Array.isArray(state.relationshipCategories)
      ? state.relationshipCategories
      : ['Amistad', 'Familia', 'Trabajo', 'Pareja'],
    sheets_connection: sanitizeSheetsConnection(state.sheetsConnection),
  };
}

export function fromDbUserProfile(
  row: Record<string, unknown> | null,
  defaults: BalanceDataState
): {
  preferences: UserPreferences;
  paymentMethods: string[];
  relationshipCategories: string[];
  sheetsConnection: SheetsConnectionMetadata | null;
} {
  if (!row) {
    return {
      preferences: defaults.preferences,
      paymentMethods: defaults.paymentMethods,
      relationshipCategories: defaults.relationshipCategories,
      sheetsConnection: null,
    };
  }

  const rawPrivacy =
    row.privacy && typeof row.privacy === 'object'
      ? (row.privacy as Partial<UserPreferences['privacy']>)
      : {};

  return {
    preferences: {
      name: String(row.name ?? defaults.preferences.name),
      email: String(row.email ?? defaults.preferences.email),
      city: row.city ? String(row.city) : defaults.preferences.city,
      role: row.role ? String(row.role) : defaults.preferences.role,
      personalMotto: String(row.personal_motto ?? defaults.preferences.personalMotto),
      currency: (row.currency as UserPreferences['currency']) ?? defaults.preferences.currency,
      weekStart: (row.week_start as UserPreferences['weekStart']) ?? defaults.preferences.weekStart,
      morningCheckIn:
        typeof row.morning_check_in === 'boolean'
          ? row.morning_check_in
          : defaults.preferences.morningCheckIn,
      weeklyDigest:
        typeof row.weekly_digest === 'boolean'
          ? row.weekly_digest
          : defaults.preferences.weeklyDigest,
      gentleReminders:
        typeof row.gentle_reminders === 'boolean'
          ? row.gentle_reminders
          : defaults.preferences.gentleReminders,
      aiTone: (row.ai_tone as UserPreferences['aiTone']) ?? defaults.preferences.aiTone,
      privacy: {
        ...DEFAULT_PRIVACY_PREFERENCES,
        ...rawPrivacy,
      },
    },
    paymentMethods: Array.isArray(row.payment_methods)
      ? row.payment_methods.map(String)
      : defaults.paymentMethods,
    relationshipCategories: Array.isArray(row.relationship_categories)
      ? row.relationship_categories.map(String)
      : defaults.relationshipCategories,
    sheetsConnection: sanitizeSheetsConnection(
      row.sheets_connection as SheetsConnectionMetadata | null | undefined
    ),
  };
}

export function toDbLifeSpace(userId: string, space: LifeSpace) {
  return {
    user_id: userId,
    id: space.id,
    slug: space.slug ?? space.id,
    name: space.name,
    intention: space.intention ?? '',
    rhythm: normalizeRhythm(space.rhythm),
    tone: normalizeTone(space.tone),
    icon_name: space.iconName ?? 'Compass',
    objectives: Array.isArray(space.objectives) ? space.objectives : [],
    active_notes: clampInt(space.activeNotes, 0, 100000, 0),
    weekly_focus_share: clampInt(space.weeklyFocusShare, 0, 100, 0),
    visible: Boolean(space.visible),
    archived: Boolean(space.archived),
    sort_order: clampInt(space.sortOrder, 0, 10000, 0),
  };
}

export function fromDbLifeSpace(row: Record<string, unknown>): LifeSpace {
  return {
    id: String(row.id),
    slug: row.slug ? String(row.slug) : String(row.id),
    userId: row.user_id ? String(row.user_id) : undefined,
    name: String(row.name ?? ''),
    intention: String(row.intention ?? ''),
    rhythm: normalizeRhythm(String(row.rhythm ?? 'Activo')),
    tone: normalizeTone(String(row.tone ?? 'petrol')),
    iconName: (row.icon_name as SpaceIconName) ?? 'Compass',
    objectives: Array.isArray(row.objectives) ? row.objectives.map(String) : [],
    activeNotes: Number(row.active_notes ?? 0),
    weeklyFocusShare: Number(row.weekly_focus_share ?? 0),
    visible: row.visible !== false,
    archived: Boolean(row.archived),
    sortOrder: Number(row.sort_order ?? 0),
  };
}

export function toDbEnergyState(
  userId: string,
  energy: EnergyState,
  hasWellbeingCheckIn: boolean,
  dateKey: string
) {
  return {
    user_id: userId,
    date_key: dateKey,
    physical: clampInt(energy.physical, 0, 5, 0),
    mental: clampInt(energy.mental, 0, 5, 0),
    emotional_label: energy.emotionalLabel ?? 'Neutral',
    emotional_options: Array.isArray(energy.emotionalOptions) ? energy.emotionalOptions : [],
    custom_mood_text: energy.customMoodText ?? '',
    has_checkin: Boolean(hasWellbeingCheckIn),
  };
}

export function fromDbEnergyState(
  row: Record<string, unknown> | null,
  defaults: BalanceDataState
): {
  energy: EnergyState;
  hasWellbeingCheckIn: boolean;
  lastCheckInDateKey: string | null;
} {
  if (!row) {
    return {
      energy: defaults.energy,
      hasWellbeingCheckIn: false,
      lastCheckInDateKey: null,
    };
  }
  const todayKey = formatCurrentDateMeta().dateKey;
  const rowDateKey = String(row.date_key ?? '');
  const sameDay = Boolean(row.has_checkin) && rowDateKey === todayKey;

  return {
    energy: sameDay
      ? {
          physical: clampInt(row.physical, 0, 5, 0),
          mental: clampInt(row.mental, 0, 5, 0),
          emotionalLabel: (row.emotional_label as MoodOption) ?? 'Neutral',
          emotionalOptions: Array.isArray(row.emotional_options)
            ? (row.emotional_options as MoodOption[])
            : defaults.energy.emotionalOptions,
          customMoodText: String(row.custom_mood_text ?? ''),
        }
      : defaults.energy,
    hasWellbeingCheckIn: sameDay,
    lastCheckInDateKey: rowDateKey || null,
  };
}

export function toDbIntention(
  userId: string,
  item: DailyIntention,
  validSpaceIds: Set<string>
) {
  return {
    user_id: userId,
    id: item.id,
    title: item.title,
    space_id: item.spaceId && validSpaceIds.has(item.spaceId) ? item.spaceId : null,
    space_name: item.spaceName,
    time_window: item.timeWindow ?? 'Hoy',
    completed: Boolean(item.completed),
    is_suggested_initial: Boolean(item.isSuggestedInitial),
    cognitive_load: item.cognitiveLoad ?? null,
    physical_load: item.physicalLoad ?? null,
    steps: Array.isArray(item.steps) ? item.steps : null,
    is_rest: Boolean(item.isRest),
    postponed_to: item.postponedTo ?? null,
    origin: normalizeOrigin(item.origin),
  };
}

export function fromDbIntention(row: Record<string, unknown>): DailyIntention {
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    spaceId: row.space_id ? String(row.space_id) : '',
    spaceName: String(row.space_name ?? 'Bienestar'),
    timeWindow: String(row.time_window ?? 'Hoy'),
    completed: Boolean(row.completed),
    isSuggestedInitial: row.is_suggested_initial ? true : undefined,
    cognitiveLoad: (row.cognitive_load as DailyIntention['cognitiveLoad']) ?? undefined,
    physicalLoad: (row.physical_load as DailyIntention['physicalLoad']) ?? undefined,
    steps: Array.isArray(row.steps) ? row.steps.map(String) : undefined,
    isRest: row.is_rest ? true : undefined,
    postponedTo: row.postponed_to ? String(row.postponed_to) : undefined,
    origin: normalizeOrigin(row.origin ? String(row.origin) : undefined),
  };
}

export function toDbCommitment(
  userId: string,
  item: Commitment,
  validSpaceIds: Set<string>
) {
  return {
    user_id: userId,
    id: item.id,
    title: item.title,
    space_id: item.spaceId && validSpaceIds.has(item.spaceId) ? item.spaceId : null,
    space_name: item.spaceName,
    day_index: clampInt(item.dayIndex, 0, 6, 0),
    date_label: item.dateLabel,
    start_time: item.startTime,
    duration: item.duration ?? '45 min',
    kind: item.kind ?? 'Enfoque',
    completed: Boolean(item.completed),
  };
}

export function fromDbCommitment(row: Record<string, unknown>): Commitment {
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    spaceId: row.space_id ? String(row.space_id) : '',
    spaceName: String(row.space_name ?? 'Bienestar'),
    dayIndex: clampInt(row.day_index, 0, 6, 0),
    dateLabel: String(row.date_label ?? ''),
    startTime: String(row.start_time ?? '09:00'),
    duration: String(row.duration ?? '45 min'),
    kind: (row.kind as Commitment['kind']) ?? 'Enfoque',
    completed: Boolean(row.completed),
  };
}

export function toDbGoal(
  userId: string,
  goal: PersonalGoal,
  validSpaceIds: Set<string>
) {
  return {
    user_id: userId,
    id: goal.id,
    title: goal.title,
    description: goal.description ?? null,
    category: goal.category || 'Personal',
    space_id: goal.spaceId && validSpaceIds.has(goal.spaceId) ? goal.spaceId : null,
    space_name: goal.spaceName,
    target_date: safeIsoDate(goal.targetDate),
    priority: goal.priority ?? 'media',
    status: goal.status ?? 'en_progreso',
    progress: clampInt(goal.progress, 0, 100, 0),
    origin: normalizeOrigin(goal.origin),
    created_at: safeIsoTimestamp(goal.createdAt),
    updated_at: safeIsoTimestamp(goal.updatedAt),
  };
}

export function fromDbGoal(row: Record<string, unknown>): PersonalGoal {
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    description: row.description ? String(row.description) : undefined,
    category: String(row.category ?? 'Personal'),
    spaceId: row.space_id ? String(row.space_id) : '',
    spaceName: String(row.space_name ?? 'Bienestar'),
    targetDate: row.target_date ? String(row.target_date) : undefined,
    priority: (row.priority as GoalPriority) ?? 'media',
    status: (row.status as GoalStatus) ?? 'en_progreso',
    progress: clampInt(row.progress, 0, 100, 0),
    origin: normalizeOrigin(row.origin ? String(row.origin) : undefined),
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
    updatedAt: row.updated_at ? String(row.updated_at) : new Date().toISOString(),
  };
}

export function toDbEvolutionPoint(userId: string, point: EvolutionPoint) {
  return {
    user_id: userId,
    id: point.id,
    date_key: point.dateKey ?? null,
    date_label: point.dateLabel,
    full_date: point.fullDate,
    recorded_at: safeIsoTimestamp(point.timestamp),
    physical: clampInt(point.physical, 1, 10, 6),
    mental: clampInt(point.mental, 1, 10, 6),
    calm: clampInt(point.calm, 1, 10, 6),
    mood: point.mood ?? null,
    custom_mood_text: point.customMoodText ?? null,
    mood_score: typeof point.moodScore === 'number' ? point.moodScore : null,
    reflection: point.reflection ?? '',
    context_note: point.contextNote ?? null,
    completed_tasks_snapshot:
      typeof point.completedTasksSnapshot === 'number' ? point.completedTasksSnapshot : null,
    source: point.source ?? null,
  };
}

export function fromDbEvolutionPoint(row: Record<string, unknown>): EvolutionPoint {
  return {
    id: String(row.id),
    dateKey: row.date_key ? String(row.date_key) : undefined,
    dateLabel: String(row.date_label ?? ''),
    fullDate: String(row.full_date ?? ''),
    timestamp: row.recorded_at ? String(row.recorded_at) : undefined,
    physical: clampInt(row.physical, 1, 10, 6),
    mental: clampInt(row.mental, 1, 10, 6),
    calm: clampInt(row.calm, 1, 10, 6),
    mood: row.mood ? (String(row.mood) as MoodOption) : undefined,
    customMoodText: row.custom_mood_text ? String(row.custom_mood_text) : undefined,
    moodScore:
      row.mood_score !== null && row.mood_score !== undefined
        ? Number(row.mood_score)
        : undefined,
    reflection: String(row.reflection ?? ''),
    contextNote: row.context_note ? String(row.context_note) : undefined,
    completedTasksSnapshot:
      row.completed_tasks_snapshot !== null && row.completed_tasks_snapshot !== undefined
        ? Number(row.completed_tasks_snapshot)
        : undefined,
    source: (row.source as EvolutionPoint['source']) ?? undefined,
  };
}

export function toDbDiaryEntry(userId: string, entry: DiaryEntry) {
  return {
    user_id: userId,
    id: entry.id,
    date_key: entry.dateKey,
    date_label: entry.dateLabel,
    updated_at_label: entry.updatedAt,
    summary: entry.summary,
    highlights: Array.isArray(entry.highlights) ? entry.highlights : [],
    chat_topics: Array.isArray(entry.chatTopics) ? entry.chatTopics : [],
    mood_label: entry.moodLabel ?? null,
    energy_note: entry.energyNote ?? null,
    productivity_note: entry.productivityNote ?? null,
    weak_area_note: entry.weakAreaNote ?? null,
    personal_note: entry.personalNote ?? null,
    ai_generated: Boolean(entry.aiGenerated),
    origin: normalizeOrigin(entry.origin ?? (entry.aiGenerated ? 'ia' : 'manual')),
  };
}

export function fromDbDiaryEntry(row: Record<string, unknown>): DiaryEntry {
  return {
    id: String(row.id),
    dateKey: String(row.date_key ?? ''),
    dateLabel: String(row.date_label ?? ''),
    updatedAt: String(row.updated_at_label ?? ''),
    summary: String(row.summary ?? ''),
    highlights: Array.isArray(row.highlights) ? row.highlights.map(String) : [],
    chatTopics: Array.isArray(row.chat_topics) ? row.chat_topics.map(String) : [],
    moodLabel: row.mood_label ? String(row.mood_label) : undefined,
    energyNote: row.energy_note ? String(row.energy_note) : undefined,
    productivityNote: row.productivity_note ? String(row.productivity_note) : undefined,
    weakAreaNote: row.weak_area_note ? String(row.weak_area_note) : undefined,
    personalNote: row.personal_note ? String(row.personal_note) : undefined,
    aiGenerated: Boolean(row.ai_generated),
    origin: normalizeOrigin(row.origin ? String(row.origin) : undefined),
  };
}

export function toDbConversation(userId: string, turn: StoredConversationTurn) {
  return {
    user_id: userId,
    id: turn.id,
    sender: turn.sender,
    text: turn.text,
    proactive_question: turn.proactiveQuestion ?? null,
    captured_signals: Array.isArray(turn.capturedSignals) ? turn.capturedSignals : null,
    created_at: safeIsoTimestamp(turn.createdAt),
  };
}

export function fromDbConversation(row: Record<string, unknown>): StoredConversationTurn {
  return {
    id: String(row.id),
    sender: row.sender === 'user' ? 'user' : 'assistant',
    text: String(row.text ?? ''),
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
    proactiveQuestion: row.proactive_question ? String(row.proactive_question) : undefined,
    capturedSignals: Array.isArray(row.captured_signals)
      ? (row.captured_signals as StoredConversationTurn['capturedSignals'])
      : undefined,
  };
}

export function toDbAiMemory(userId: string, record: AiMemoryRecord) {
  return {
    user_id: userId,
    id: record.id,
    title: record.title,
    content: record.content,
    category: record.category,
    space_name: record.spaceName,
    origin: normalizeOrigin(record.origin),
    created_at_label: record.createdAt ?? '',
    updated_at_label: record.updatedAt ?? '',
  };
}

export function fromDbAiMemory(row: Record<string, unknown>): AiMemoryRecord {
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    content: String(row.content ?? ''),
    category: (row.category as AiMemoryRecord['category']) ?? 'insight',
    spaceName: String(row.space_name ?? 'Bienestar'),
    origin: normalizeOrigin(row.origin ? String(row.origin) : undefined),
    createdAt: String(row.created_at_label || row.created_at || ''),
    updatedAt: String(row.updated_at_label || row.updated_at || ''),
  };
}

export interface DbFinanceCategoryRow {
  user_id: string;
  name: string;
  linked_space_name: string;
  tone: AccentTone;
  is_custom: boolean;
}

export function buildDbFinanceCategories(
  userId: string,
  customCategories: CustomFinanceCategoryConfig[],
  overrides: Record<string, string>
): DbFinanceCategoryRow[] {
  const map = new Map<string, DbFinanceCategoryRow>();

  for (const cat of customCategories) {
    const cleanName = cat.name.trim();
    if (!cleanName) continue;
    map.set(cleanName, {
      user_id: userId,
      name: cleanName,
      linked_space_name: overrides[cleanName] || cat.linkedSpaceName || 'Finanzas',
      tone: normalizeTone(cat.tone),
      is_custom: true,
    });
  }

  for (const [catName, spaceName] of Object.entries(overrides)) {
    const cleanName = catName.trim();
    if (!cleanName || !spaceName) continue;
    const existing = map.get(cleanName);
    if (existing) {
      existing.linked_space_name = spaceName;
    } else {
      map.set(cleanName, {
        user_id: userId,
        name: cleanName,
        linked_space_name: spaceName,
        tone: 'petrol',
        is_custom: false,
      });
    }
  }

  return Array.from(map.values());
}

export function fromDbFinanceCategories(rows: Record<string, unknown>[]): {
  customFinanceCategories: CustomFinanceCategoryConfig[];
  categorySpaceOverrides: Record<string, string>;
} {
  const customFinanceCategories: CustomFinanceCategoryConfig[] = [];
  const categorySpaceOverrides: Record<string, string> = {};

  for (const row of rows) {
    const name = String(row.name ?? '').trim();
    if (!name) continue;
    const linkedSpaceName = String(row.linked_space_name ?? 'Finanzas');
    if (row.is_custom) {
      customFinanceCategories.push({
        name,
        linkedSpaceName,
        tone: normalizeTone(row.tone ? String(row.tone) : undefined),
      });
    }
    categorySpaceOverrides[name] = linkedSpaceName;
  }

  return { customFinanceCategories, categorySpaceOverrides };
}

export function toDbFinanceAccount(userId: string, acc: FinanceAccount) {
  return {
    user_id: userId,
    id: acc.id,
    name: acc.name,
    balance: Number(acc.balance) || 0,
    savings_start: Number(acc.savingsStart) || 0,
    kind: acc.kind ?? 'banco',
  };
}

export function fromDbFinanceAccount(row: Record<string, unknown>): FinanceAccount {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    balance: Number(row.balance ?? 0),
    savingsStart: Number(row.savings_start ?? 0),
    kind: (row.kind as FinanceAccount['kind']) ?? 'banco',
  };
}

export function toDbFinanceDebt(userId: string, debt: FinanceDebt) {
  return {
    user_id: userId,
    id: debt.id,
    name: debt.name,
    total_owed: Math.max(0, Number(debt.totalOwed) || 0),
    monthly_payment: Math.max(0, Number(debt.monthlyPayment) || 0),
    due_day: debt.dueDay ?? '',
    linked_space_name: debt.linkedSpaceName || 'Finanzas',
  };
}

export function fromDbFinanceDebt(row: Record<string, unknown>): FinanceDebt {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    totalOwed: Number(row.total_owed ?? 0),
    monthlyPayment: Number(row.monthly_payment ?? 0),
    dueDay: row.due_day ? String(row.due_day) : '',
    linkedSpaceName: String(row.linked_space_name ?? 'Finanzas'),
  };
}

export function toDbFinanceMovement(userId: string, mov: FinanceMovement) {
  return {
    user_id: userId,
    id: mov.id,
    concept: mov.concept,
    category: mov.category,
    movement_date: mov.date,
    amount: Math.max(0, Number(mov.amount) || 0),
    type: mov.type === 'ingreso' ? 'ingreso' : 'gasto',
    space_name: mov.spaceName || 'Finanzas',
    payment_method: mov.paymentMethod || 'Sin definir',
    origin: normalizeOrigin(mov.origin),
    created_at: safeIsoTimestamp(mov.createdAt),
  };
}

export function fromDbFinanceMovement(row: Record<string, unknown>): FinanceMovement {
  return {
    id: String(row.id),
    concept: String(row.concept ?? ''),
    category: String(row.category ?? 'General'),
    date: String(row.movement_date ?? ''),
    amount: Number(row.amount ?? 0),
    type: row.type === 'ingreso' ? 'ingreso' : 'gasto',
    spaceName: String(row.space_name ?? 'Finanzas'),
    paymentMethod: row.payment_method ? String(row.payment_method) : 'Sin definir',
    origin: normalizeOrigin(row.origin ? String(row.origin) : undefined),
    createdAt: row.created_at ? String(row.created_at) : undefined,
  };
}

export function toDbLibraryEntry(userId: string, entry: LibraryEntry) {
  return {
    user_id: userId,
    id: entry.id,
    title: entry.title,
    category: entry.category ?? 'Nota',
    space_name: entry.spaceName ?? 'Bienestar',
    updated_at_label: entry.updatedAt ?? '',
    content: entry.content ?? '',
    origin: normalizeOrigin(entry.origin),
  };
}

export function fromDbLibraryEntry(row: Record<string, unknown>): LibraryEntry {
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    category: (row.category as LibraryCategory) ?? 'Nota',
    spaceName: String(row.space_name ?? 'Bienestar'),
    updatedAt: String(row.updated_at_label ?? ''),
    content: String(row.content ?? ''),
    origin: normalizeOrigin(row.origin ? String(row.origin) : undefined),
  };
}

export function toDbActivity(userId: string, item: ActivityEntry) {
  return {
    user_id: userId,
    id: item.id,
    description: item.description,
    space_name: item.spaceName,
    time_label: item.timeLabel,
  };
}

export function fromDbActivity(row: Record<string, unknown>): ActivityEntry {
  return {
    id: String(row.id),
    description: String(row.description ?? ''),
    spaceName: String(row.space_name ?? ''),
    timeLabel: String(row.time_label ?? ''),
  };
}

export function toDbRelationshipPerson(userId: string, person: RelationshipPerson) {
  return {
    user_id: userId,
    id: person.id,
    name: person.name,
    aliases: Array.isArray(person.aliases) ? person.aliases : [],
    kind: person.kind || 'Amistad',
    bond_nature: person.bondNature ?? null,
    important_notes: Array.isArray(person.importantNotes) ? person.importantNotes : [],
    evolution_note: person.evolutionNote ?? null,
    created_at_label: person.createdAt ?? '',
    updated_at_label: person.updatedAt ?? '',
  };
}

export function fromDbRelationshipPerson(row: Record<string, unknown>): RelationshipPerson {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    aliases: Array.isArray(row.aliases) ? row.aliases.map(String) : [],
    kind: String(row.kind ?? 'Amistad'),
    bondNature: row.bond_nature ? String(row.bond_nature) : undefined,
    importantNotes: Array.isArray(row.important_notes)
      ? row.important_notes.map(String)
      : [],
    evolutionNote: row.evolution_note ? String(row.evolution_note) : undefined,
    createdAt: String(row.created_at_label || row.created_at || ''),
    updatedAt: String(row.updated_at_label || row.updated_at || ''),
  };
}

export function toDbRelationshipInteraction(
  userId: string,
  item: RelationshipInteraction
) {
  return {
    user_id: userId,
    id: item.id,
    person_id: item.personId,
    date_key: item.dateKey,
    date_label: item.dateLabel,
    full_date: item.fullDate,
    type: item.type,
    activity: item.activity ?? null,
    location: item.location ?? null,
    fact_summary: item.factSummary,
    shared_topic: item.sharedTopic ?? null,
    user_feeling: item.userFeeling,
    emotional_wellbeing_score: clampInt(item.emotionalWellbeingScore, 1, 10, 7),
    initiative: item.initiative ?? 'no_especificada',
    perception_note: item.perceptionNote ?? null,
    remember_detail: item.rememberDetail ?? null,
    linked_energy_snapshot: item.linkedEnergySnapshot ?? null,
    source_quote: item.sourceQuote ?? null,
    origin: normalizeOrigin(item.origin),
  };
}

export function fromDbRelationshipInteraction(
  row: Record<string, unknown>
): RelationshipInteraction {
  return {
    id: String(row.id),
    personId: String(row.person_id ?? ''),
    dateKey: String(row.date_key ?? ''),
    dateLabel: String(row.date_label ?? ''),
    fullDate: String(row.full_date ?? ''),
    type: (row.type as InteractionType) ?? 'conversacion',
    activity: row.activity ? String(row.activity) : undefined,
    location: row.location ? String(row.location) : undefined,
    factSummary: String(row.fact_summary ?? ''),
    sharedTopic: row.shared_topic ? String(row.shared_topic) : undefined,
    userFeeling: String(row.user_feeling ?? ''),
    emotionalWellbeingScore: clampInt(row.emotional_wellbeing_score, 1, 10, 7),
    initiative: (row.initiative as InitiativeSide) ?? 'no_especificada',
    perceptionNote: row.perception_note ? String(row.perception_note) : undefined,
    rememberDetail: row.remember_detail ? String(row.remember_detail) : undefined,
    linkedEnergySnapshot: row.linked_energy_snapshot
      ? String(row.linked_energy_snapshot)
      : undefined,
    sourceQuote: row.source_quote ? String(row.source_quote) : undefined,
    origin: normalizeOrigin(row.origin ? String(row.origin) : undefined),
  };
}

// ============================================================================
// ADAPTADOR PRINCIPAL DE SUPABASE (18 TABLAS, RLS + IDEMPOTENCIA)
// ============================================================================

export class SupabaseBalanceAdapter {
  readonly providerName = 'supabase' as const;
  private injectedClient: SupabaseClient | null;

  constructor(client?: SupabaseClient | null) {
    this.injectedClient = client ?? null;
  }

  private requireClient(): SupabaseClient {
    const client = this.injectedClient ?? getSupabaseClient();
    if (!client) {
      throw new Error('Supabase no está configurado en el entorno actual.');
    }
    return client;
  }

  private async upsertTable(
    table: string,
    rows: Record<string, unknown>[],
    onConflict: string,
    keyColumn: string
  ): Promise<void> {
    if (rows.length === 0) return;
    const client = this.requireClient();
    const deduped = deduplicateRows(rows, (r) => String(r[keyColumn] ?? ''));
    const { error } = await client.from(table).upsert(deduped, { onConflict });
    if (error) {
      throw new Error(sanitizeSupabaseError(error, `Error guardando ${table}`));
    }
  }

  private async deleteKeysFromTable(
    table: string,
    userId: string,
    keyColumn: string,
    keys: string[]
  ): Promise<void> {
    if (keys.length === 0) return;
    const client = this.requireClient();
    const { error } = await client
      .from(table)
      .delete()
      .eq('user_id', userId)
      .in(keyColumn, keys);
    if (error) {
      throw new Error(sanitizeSupabaseError(error, `Error eliminando en ${table}`));
    }
  }

  /**
   * Carga todas las entidades del usuario autenticado en paralelo.
   * Las políticas RLS aseguran aislamiento estricto por user_id.
   */
  async loadState(userId: string): Promise<{
    state: BalanceDataState;
    hasRemoteData: boolean;
    counts: EntityCountSummary;
  }> {
    const client = this.requireClient();
    const defaults = createDefaultBalanceState();

    const [
      profileRes,
      spacesRes,
      energyRes,
      intentionsRes,
      commitmentsRes,
      goalsRes,
      evolutionRes,
      diaryRes,
      conversationsRes,
      memoriesRes,
      finCatsRes,
      finAccountsRes,
      finDebtsRes,
      finMovsRes,
      libraryRes,
      activityRes,
      peopleRes,
      interactionsRes,
    ] = await Promise.all([
      client.from('user_profiles').select('*').eq('user_id', userId).maybeSingle(),
      client.from('life_spaces').select('*').eq('user_id', userId).order('sort_order', { ascending: true }),
      client.from('daily_energy_states').select('*').eq('user_id', userId).order('date_key', { ascending: false }).limit(1),
      client.from('daily_intentions').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
      client.from('commitments').select('*').eq('user_id', userId).order('day_index', { ascending: true }),
      client.from('personal_goals').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      client.from('evolution_points').select('*').eq('user_id', userId).order('recorded_at', { ascending: true }),
      client.from('diary_entries').select('*').eq('user_id', userId).order('date_key', { ascending: false }),
      client.from('conversations').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
      client.from('ai_memories').select('*').eq('user_id', userId).order('updated_at', { ascending: false }),
      client.from('finance_categories').select('*').eq('user_id', userId),
      client.from('finance_accounts').select('*').eq('user_id', userId),
      client.from('finance_debts').select('*').eq('user_id', userId),
      client.from('finance_movements').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      client.from('library_entries').select('*').eq('user_id', userId).order('updated_at', { ascending: false }),
      client.from('activity_logs').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(25),
      client.from('relationship_people').select('*').eq('user_id', userId).order('updated_at', { ascending: false }),
      client.from('relationship_interactions').select('*').eq('user_id', userId).order('date_key', { ascending: false }),
    ]);

    const responses = [
      profileRes,
      spacesRes,
      energyRes,
      intentionsRes,
      commitmentsRes,
      goalsRes,
      evolutionRes,
      diaryRes,
      conversationsRes,
      memoriesRes,
      finCatsRes,
      finAccountsRes,
      finDebtsRes,
      finMovsRes,
      libraryRes,
      activityRes,
      peopleRes,
      interactionsRes,
    ];
    for (const r of responses) {
      if (r.error) {
        throw new Error(sanitizeSupabaseError(r.error, 'Error leyendo datos desde Supabase'));
      }
    }

    const spacesRows = (spacesRes.data ?? []) as Record<string, unknown>[];
    const intentionsRows = (intentionsRes.data ?? []) as Record<string, unknown>[];
    const commitmentsRows = (commitmentsRes.data ?? []) as Record<string, unknown>[];
    const goalsRows = (goalsRes.data ?? []) as Record<string, unknown>[];
    const evolutionRows = (evolutionRes.data ?? []) as Record<string, unknown>[];
    const diaryRows = (diaryRes.data ?? []) as Record<string, unknown>[];
    const conversationsRows = (conversationsRes.data ?? []) as Record<string, unknown>[];
    const memoriesRows = (memoriesRes.data ?? []) as Record<string, unknown>[];
    const finCatsRows = (finCatsRes.data ?? []) as Record<string, unknown>[];
    const finAccountsRows = (finAccountsRes.data ?? []) as Record<string, unknown>[];
    const finDebtsRows = (finDebtsRes.data ?? []) as Record<string, unknown>[];
    const finMovsRows = (finMovsRes.data ?? []) as Record<string, unknown>[];
    const libraryRows = (libraryRes.data ?? []) as Record<string, unknown>[];
    const activityRows = (activityRes.data ?? []) as Record<string, unknown>[];
    const peopleRows = (peopleRes.data ?? []) as Record<string, unknown>[];
    const interactionsRows = (interactionsRes.data ?? []) as Record<string, unknown>[];

    const counts: EntityCountSummary = {
      spaces: spacesRows.length,
      intentions: intentionsRows.length,
      commitments: commitmentsRows.length,
      goals: goalsRows.length,
      evolution: evolutionRows.length,
      diary: diaryRows.length,
      conversations: conversationsRows.length,
      aiMemories: memoriesRows.length,
      financeCategories: finCatsRows.length,
      financeAccounts: finAccountsRows.length,
      financeDebts: finDebtsRows.length,
      movements: finMovsRows.length,
      library: libraryRows.length,
      activity: activityRows.length,
      relationshipPeople: peopleRows.length,
      relationshipInteractions: interactionsRows.length,
    };

    const totalRemoteRecords = Object.values(counts).reduce((sum, n) => sum + n, 0);
    const hasRemoteData = totalRemoteRecords > 0;

    const profileHydrated = fromDbUserProfile(
      (profileRes.data as Record<string, unknown> | null) ?? null,
      defaults
    );
    const energyHydrated = fromDbEnergyState(
      ((energyRes.data ?? [])[0] as Record<string, unknown> | undefined) ?? null,
      defaults
    );
    const finCatsHydrated = fromDbFinanceCategories(finCatsRows);

    const state: BalanceDataState = {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      preferences: profileHydrated.preferences,
      paymentMethods: profileHydrated.paymentMethods,
      relationshipCategories: profileHydrated.relationshipCategories,
      sheetsConnection: profileHydrated.sheetsConnection,
      energy: energyHydrated.energy,
      hasWellbeingCheckIn: energyHydrated.hasWellbeingCheckIn,
      lastCheckInDateKey: energyHydrated.lastCheckInDateKey,
      spaces: spacesRows.length > 0 ? spacesRows.map(fromDbLifeSpace) : defaults.spaces,
      intentions: intentionsRows.map(fromDbIntention),
      commitments: commitmentsRows.map(fromDbCommitment),
      goals: goalsRows.map(fromDbGoal),
      evolution: evolutionRows.map(fromDbEvolutionPoint),
      diary: diaryRows.map(fromDbDiaryEntry),
      conversations: conversationsRows.map(fromDbConversation),
      aiMemories: memoriesRows.map(fromDbAiMemory),
      customFinanceCategories: finCatsHydrated.customFinanceCategories,
      categorySpaceOverrides: finCatsHydrated.categorySpaceOverrides,
      financeAccounts: finAccountsRows.map(fromDbFinanceAccount),
      financeDebts: finDebtsRows.map(fromDbFinanceDebt),
      movements: finMovsRows.map(fromDbFinanceMovement),
      library: libraryRows.map(fromDbLibraryEntry),
      activity: activityRows.map(fromDbActivity),
      relationshipPeople: peopleRows.map(fromDbRelationshipPerson),
      relationshipInteractions: interactionsRows.map(fromDbRelationshipInteraction),
    };

    return { state, hasRemoteData, counts };
  }

  async getCloudCounts(userId: string): Promise<EntityCountSummary> {
    const { counts } = await this.loadState(userId);
    return counts;
  }

  /**
   * Persiste un snapshot completo en estricto orden de llaves foráneas
   * (idempotente mediante UPSERT con claves compuestas por usuario).
   * Por defecto NO elimina registros remotos que no estén en el payload (modo merge seguro).
   */
  async saveFullState(userId: string, state: BalanceDataState): Promise<void> {
    const validSpaceIds = new Set(state.spaces.map((s) => s.id));
    const validPersonIds = new Set(state.relationshipPeople.map((p) => p.id));
    const energyDateKey = state.lastCheckInDateKey || formatCurrentDateMeta().dateKey;

    // Fase 1: entidades padre (user_profiles, life_spaces, relationship_people)
    await Promise.all([
      this.upsertTable('user_profiles', [toDbUserProfile(userId, state)], 'user_id', 'user_id'),
      this.upsertTable(
        'life_spaces',
        state.spaces.map((s) => toDbLifeSpace(userId, s)),
        'user_id,id',
        'id'
      ),
      this.upsertTable(
        'relationship_people',
        state.relationshipPeople.map((p) => toDbRelationshipPerson(userId, p)),
        'user_id,id',
        'id'
      ),
    ]);

    const financeCategoryRows = buildDbFinanceCategories(
      userId,
      state.customFinanceCategories,
      state.categorySpaceOverrides
    );

    const validInteractions = state.relationshipInteractions.filter((i) =>
      validPersonIds.has(i.personId)
    );

    // Fase 2: entidades dependientes e independientes en paralelo
    await Promise.all([
      this.upsertTable(
        'daily_energy_states',
        [toDbEnergyState(userId, state.energy, state.hasWellbeingCheckIn, energyDateKey)],
        'user_id,date_key',
        'date_key'
      ),
      this.upsertTable(
        'daily_intentions',
        state.intentions.map((i) => toDbIntention(userId, i, validSpaceIds)),
        'user_id,id',
        'id'
      ),
      this.upsertTable(
        'commitments',
        state.commitments.map((c) => toDbCommitment(userId, c, validSpaceIds)),
        'user_id,id',
        'id'
      ),
      this.upsertTable(
        'personal_goals',
        state.goals.map((g) => toDbGoal(userId, g, validSpaceIds)),
        'user_id,id',
        'id'
      ),
      this.upsertTable(
        'evolution_points',
        state.evolution.map((e) => toDbEvolutionPoint(userId, e)),
        'user_id,id',
        'id'
      ),
      this.upsertTable(
        'diary_entries',
        state.diary.map((d) => toDbDiaryEntry(userId, d)),
        'user_id,id',
        'id'
      ),
      this.upsertTable(
        'conversations',
        state.conversations.map((c) => toDbConversation(userId, c)),
        'user_id,id',
        'id'
      ),
      this.upsertTable(
        'ai_memories',
        state.aiMemories.map((m) => toDbAiMemory(userId, m)),
        'user_id,id',
        'id'
      ),
      this.upsertTable(
        'finance_categories',
        financeCategoryRows as unknown as Record<string, unknown>[],
        'user_id,name',
        'name'
      ),
      this.upsertTable(
        'finance_accounts',
        state.financeAccounts.map((a) => toDbFinanceAccount(userId, a)),
        'user_id,id',
        'id'
      ),
      this.upsertTable(
        'finance_debts',
        state.financeDebts.map((d) => toDbFinanceDebt(userId, d)),
        'user_id,id',
        'id'
      ),
      this.upsertTable(
        'finance_movements',
        state.movements.map((m) => toDbFinanceMovement(userId, m)),
        'user_id,id',
        'id'
      ),
      this.upsertTable(
        'library_entries',
        state.library.map((l) => toDbLibraryEntry(userId, l)),
        'user_id,id',
        'id'
      ),
      this.upsertTable(
        'activity_logs',
        state.activity.map((a) => toDbActivity(userId, a)),
        'user_id,id',
        'id'
      ),
      this.upsertTable(
        'relationship_interactions',
        validInteractions.map((i) => toDbRelationshipInteraction(userId, i)),
        'user_id,id',
        'id'
      ),
    ]);
  }

  /**
   * Sincronización incremental: solo envía a Supabase las tablas y filas que cambiaron
   * entre `prev` y `next`, respetando el orden de llaves foráneas.
   */
  async syncStateDiff(
    userId: string,
    prev: BalanceDataState,
    next: BalanceDataState
  ): Promise<{ syncedTables: string[] }> {
    const syncedTables: string[] = [];
    const validSpaceIds = new Set(next.spaces.map((s) => s.id));
    const validPersonIds = new Set(next.relationshipPeople.map((p) => p.id));

    // 1. Perfil + metadatos (user_profiles)
    const prevProfile = toDbUserProfile(userId, prev);
    const nextProfile = toDbUserProfile(userId, next);
    if (JSON.stringify(prevProfile) !== JSON.stringify(nextProfile)) {
      await this.upsertTable('user_profiles', [nextProfile], 'user_id', 'user_id');
      syncedTables.push('user_profiles');
    }

    // 2. Padres con FKs: life_spaces y relationship_people (upserts primero)
    const spacesDiff = computeCollectionDiff(prev.spaces, next.spaces, (s) => s.id);
    if (spacesDiff.toUpsert.length > 0) {
      await this.upsertTable(
        'life_spaces',
        spacesDiff.toUpsert.map((s) => toDbLifeSpace(userId, s)),
        'user_id,id',
        'id'
      );
      syncedTables.push('life_spaces');
    }

    const peopleDiff = computeCollectionDiff(
      prev.relationshipPeople,
      next.relationshipPeople,
      (p) => p.id
    );
    if (peopleDiff.toUpsert.length > 0) {
      await this.upsertTable(
        'relationship_people',
        peopleDiff.toUpsert.map((p) => toDbRelationshipPerson(userId, p)),
        'user_id,id',
        'id'
      );
      syncedTables.push('relationship_people');
    }

    // 3. Colecciones dependientes e independientes en paralelo
    const tasks: Promise<void>[] = [];

    const prevEnergyKey = prev.lastCheckInDateKey || formatCurrentDateMeta().dateKey;
    const nextEnergyKey = next.lastCheckInDateKey || formatCurrentDateMeta().dateKey;
    const prevEnergyRow = toDbEnergyState(
      userId,
      prev.energy,
      prev.hasWellbeingCheckIn,
      prevEnergyKey
    );
    const nextEnergyRow = toDbEnergyState(
      userId,
      next.energy,
      next.hasWellbeingCheckIn,
      nextEnergyKey
    );
    if (JSON.stringify(prevEnergyRow) !== JSON.stringify(nextEnergyRow)) {
      tasks.push(
        this.upsertTable('daily_energy_states', [nextEnergyRow], 'user_id,date_key', 'date_key').then(() => {
          syncedTables.push('daily_energy_states');
        })
      );
    }

    const scheduleCollectionSync = <T>(
      table: string,
      prevItems: T[],
      nextItems: T[],
      keyFn: (item: T) => string,
      mapFn: (item: T) => Record<string, unknown>,
      keyColumn = 'id',
      onConflict = 'user_id,id'
    ) => {
      const diff = computeCollectionDiff(prevItems, nextItems, keyFn);
      if (!diff.changed) return;
      tasks.push(
        (async () => {
          if (diff.toUpsert.length > 0) {
            await this.upsertTable(table, diff.toUpsert.map(mapFn), onConflict, keyColumn);
          }
          if (diff.toDeleteKeys.length > 0) {
            await this.deleteKeysFromTable(table, userId, keyColumn, diff.toDeleteKeys);
          }
          syncedTables.push(table);
        })()
      );
    };

    scheduleCollectionSync(
      'daily_intentions',
      prev.intentions,
      next.intentions,
      (i) => i.id,
      (i) => toDbIntention(userId, i, validSpaceIds)
    );
    scheduleCollectionSync(
      'commitments',
      prev.commitments,
      next.commitments,
      (c) => c.id,
      (c) => toDbCommitment(userId, c, validSpaceIds)
    );
    scheduleCollectionSync(
      'personal_goals',
      prev.goals,
      next.goals,
      (g) => g.id,
      (g) => toDbGoal(userId, g, validSpaceIds)
    );
    scheduleCollectionSync(
      'evolution_points',
      prev.evolution,
      next.evolution,
      (e) => e.id,
      (e) => toDbEvolutionPoint(userId, e)
    );
    scheduleCollectionSync(
      'diary_entries',
      prev.diary,
      next.diary,
      (d) => d.id,
      (d) => toDbDiaryEntry(userId, d)
    );
    scheduleCollectionSync(
      'conversations',
      prev.conversations,
      next.conversations,
      (c) => c.id,
      (c) => toDbConversation(userId, c)
    );
    scheduleCollectionSync(
      'ai_memories',
      prev.aiMemories,
      next.aiMemories,
      (m) => m.id,
      (m) => toDbAiMemory(userId, m)
    );

    const prevFinCats = buildDbFinanceCategories(
      userId,
      prev.customFinanceCategories,
      prev.categorySpaceOverrides
    );
    const nextFinCats = buildDbFinanceCategories(
      userId,
      next.customFinanceCategories,
      next.categorySpaceOverrides
    );
    scheduleCollectionSync(
      'finance_categories',
      prevFinCats,
      nextFinCats,
      (c) => c.name,
      (c) => c as unknown as Record<string, unknown>,
      'name',
      'user_id,name'
    );

    scheduleCollectionSync(
      'finance_accounts',
      prev.financeAccounts,
      next.financeAccounts,
      (a) => a.id,
      (a) => toDbFinanceAccount(userId, a)
    );
    scheduleCollectionSync(
      'finance_debts',
      prev.financeDebts,
      next.financeDebts,
      (d) => d.id,
      (d) => toDbFinanceDebt(userId, d)
    );
    scheduleCollectionSync(
      'finance_movements',
      prev.movements,
      next.movements,
      (m) => m.id,
      (m) => toDbFinanceMovement(userId, m)
    );
    scheduleCollectionSync(
      'library_entries',
      prev.library,
      next.library,
      (l) => l.id,
      (l) => toDbLibraryEntry(userId, l)
    );
    scheduleCollectionSync(
      'activity_logs',
      prev.activity,
      next.activity,
      (a) => a.id,
      (a) => toDbActivity(userId, a)
    );

    const nextValidInteractions = next.relationshipInteractions.filter((i) =>
      validPersonIds.has(i.personId)
    );
    scheduleCollectionSync(
      'relationship_interactions',
      prev.relationshipInteractions,
      nextValidInteractions,
      (i) => i.id,
      (i) => toDbRelationshipInteraction(userId, i)
    );

    await Promise.all(tasks);

    // 4. Eliminaciones de padres después de actualizar hijos
    if (spacesDiff.toDeleteKeys.length > 0) {
      await this.deleteKeysFromTable('life_spaces', userId, 'id', spacesDiff.toDeleteKeys);
      if (!syncedTables.includes('life_spaces')) syncedTables.push('life_spaces');
    }
    if (peopleDiff.toDeleteKeys.length > 0) {
      await this.deleteKeysFromTable(
        'relationship_people',
        userId,
        'id',
        peopleDiff.toDeleteKeys
      );
      if (!syncedTables.includes('relationship_people')) {
        syncedTables.push('relationship_people');
      }
    }

    return { syncedTables };
  }
}
