export type NavSection =
  | 'inicio'
  | 'resumen'
  | 'espacios'
  | 'planificacion'
  | 'evolucion'
  | 'diario'
  | 'finanzas'
  | 'biblioteca'
  | 'configuracion';

export type RecordOrigin = 'manual' | 'conversacional' | 'ia' | 'importado';

export type AccentTone = 'petrol' | 'sage' | 'lavender' | 'slate' | 'sand';

export type SpaceRhythm = 'En foco' | 'En calma' | 'Activo' | 'En pausa consciente';

export type SpaceIconName =
  | 'Briefcase'
  | 'Compass'
  | 'Heart'
  | 'Users'
  | 'Wallet'
  | 'BookOpen'
  | 'Sun'
  | 'Home'
  | 'Plane'
  | 'Sprout'
  | 'Music'
  | 'Coffee';

export interface LifeSpace {
  id: string;
  slug?: string;
  userId?: string;
  name: string;
  intention: string;
  rhythm: SpaceRhythm;
  tone: AccentTone;
  iconName: SpaceIconName;
  objectives: string[];
  activeNotes: number;
  weeklyFocusShare: number;
  visible: boolean;
  archived: boolean;
  sortOrder: number;
}

export type MoodOption =
  | 'Muy bien'
  | 'Bien'
  | 'Neutral'
  | 'Algo desanimado'
  | 'Triste'
  | 'Estresado'
  | 'Ansioso'
  | 'Frustrado'
  | 'Cansado'
  | 'Otro';

export interface EnergyState {
  physical: number; // 1 to 5
  mental: number; // 1 to 5
  emotionalLabel: MoodOption;
  emotionalOptions: MoodOption[];
  customMoodText: string;
}

export interface DailyIntention {
  id: string;
  title: string;
  spaceId: string;
  spaceName: string;
  timeWindow: string;
  completed: boolean;
  isSuggestedInitial?: boolean;
  cognitiveLoad?: 'suave' | 'medio' | 'alto';
  physicalLoad?: 'suave' | 'medio' | 'alto';
  steps?: string[];
  isRest?: boolean;
  postponedTo?: string;
  origin?: RecordOrigin;
}

export interface ActivityEntry {
  id: string;
  description: string;
  spaceName: string;
  timeLabel: string;
}

export interface Commitment {
  id: string;
  title: string;
  spaceId: string;
  spaceName: string;
  dayIndex: number; // 0 (Lun) to 6 (Dom)
  dateLabel: string;
  startTime: string;
  duration: string;
  kind: 'Enfoque' | 'Encuentro' | 'Bienestar' | 'Gestión';
  completed: boolean;
}

export interface EvolutionPoint {
  id: string;
  dateKey?: string;
  dateLabel: string;
  fullDate: string;
  timestamp?: string;
  physical: number; // 1-10
  mental: number; // 1-10
  calm: number; // 1-10
  mood?: MoodOption;
  customMoodText?: string;
  moodScore?: number; // 1-10
  reflection: string;
  contextNote?: string;
  completedTasksSnapshot?: number;
  source?: 'checkin_inicio' | 'registro_evolucion';
}

export interface FinanceCategory {
  id: string;
  name: string;
  spent: number;
  planned: number;
  tone: AccentTone;
  linkedSpaceName?: string;
}

export interface FinanceMovement {
  id: string;
  concept: string;
  category: string;
  date: string;
  amount: number;
  type: 'ingreso' | 'gasto';
  spaceName: string;
  paymentMethod?: string;
  origin?: RecordOrigin;
  createdAt?: string;
}

export interface FinanceAccount {
  id: string;
  name: string;
  balance: number;
  savingsStart: number;
  kind: 'banco' | 'billetera' | 'efectivo' | 'ahorro';
}

export interface FinanceDebt {
  id: string;
  name: string;
  totalOwed: number;
  monthlyPayment: number;
  dueDay?: string;
  linkedSpaceName: string;
}

export interface CustomFinanceCategoryConfig {
  name: string;
  linkedSpaceName: string;
  tone: AccentTone;
}

export type GoalPriority = 'alta' | 'media' | 'baja';
export type GoalStatus = 'pendiente' | 'en_progreso' | 'pausado' | 'completado';

export interface PersonalGoal {
  id: string;
  title: string;
  description?: string;
  category: string;
  spaceId: string;
  spaceName: string;
  targetDate?: string; // YYYY-MM-DD
  priority: GoalPriority;
  status: GoalStatus;
  progress: number; // 0 to 100
  origin: RecordOrigin;
  createdAt: string;
  updatedAt: string;
}

export interface AiMemoryRecord {
  id: string;
  title: string;
  content: string;
  category: 'patron' | 'preferencia' | 'insight' | 'hecho' | 'estrategia';
  spaceName: string;
  origin: RecordOrigin;
  createdAt: string;
  updatedAt: string;
}

export interface StoredConversationTurn {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  createdAt: string;
  proactiveQuestion?: string;
  capturedSignals?: CapturedSignal[];
}

export type LibraryCategory = 'Idea' | 'Nota' | 'Reflexión' | 'Recurso';

export interface LibraryEntry {
  id: string;
  title: string;
  category: LibraryCategory;
  spaceName: string;
  updatedAt: string;
  content: string;
  origin?: RecordOrigin;
}

export interface PrivacyMemoryPreferences {
  allowAiMemory: boolean;
  allowAutoDiary: boolean;
  allowRelationalMemory: boolean;
  allowFinancialCapture: boolean;
  includeWellbeingContext: boolean;
}

export interface UserPreferences {
  name: string;
  email: string;
  city?: string;
  role?: string;
  personalMotto: string;
  currency: 'USD' | 'EUR' | 'COP';
  weekStart: 'Lunes' | 'Domingo';
  morningCheckIn: boolean;
  weeklyDigest: boolean;
  gentleReminders: boolean;
  aiTone: 'Cercano y reflexivo' | 'Directo y sereno' | 'Estructurado y breve';
  privacy?: PrivacyMemoryPreferences;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export type LifeBalancePeriod = 'semana' | 'mes' | 'trimestre';

export type LifeBalanceSourceSignal =
  | 'energia'
  | 'estado_emocional'
  | 'actividades'
  | 'tiempo_dedicado'
  | 'reflexiones'
  | 'finanzas';

export interface LifeBalanceDimension {
  id: string;
  label: string;
  shortLabel: string;
  /** Escala de presencia/atención relativa (0 a 100), no es una calificación moral. */
  presence: number;
  color: string;
  softBg: string;
  sourceSignals: LifeBalanceSourceSignal[];
  exampleContext: string;
}

export interface LifeBalanceSnapshot {
  period: LifeBalancePeriod;
  periodLabel: string;
  isDemoData: boolean;
  hasHistoricalData: boolean;
  dimensions: LifeBalanceDimension[];
  summaryNote: string;
}

export interface DiaryEntry {
  id: string;
  dateKey: string; // YYYY-MM-DD
  dateLabel: string; // e.g. 'Miércoles, 25 de noviembre de 2026'
  updatedAt: string; // HH:mm
  summary: string;
  highlights: string[];
  chatTopics: string[];
  moodLabel?: string;
  energyNote?: string;
  productivityNote?: string;
  weakAreaNote?: string;
  personalNote?: string;
  aiGenerated: boolean;
  origin?: RecordOrigin;
}

export interface CapturedSignal {
  id: string;
  kind:
    | 'mood'
    | 'energy'
    | 'task_added'
    | 'task_completed'
    | 'commitment'
    | 'finance'
    | 'note'
    | 'diary'
    | 'relationship';
  label: string;
}

export type RelationshipKind = string;

export type InitiativeSide =
  | 'yo'
  | 'otra_persona'
  | 'mutua'
  | 'no_especificada';

export type InteractionType =
  | 'encuentro'
  | 'conversacion'
  | 'plan'
  | 'discusion'
  | 'experiencia'
  | 'mensaje';

export interface RelationshipInteraction {
  id: string;
  personId: string;
  dateKey: string;
  dateLabel: string;
  fullDate: string;
  type: InteractionType;
  /** Qué se hizo (síntesis breve: ej. Café y conversación, Caminata) */
  activity?: string;
  /** Dónde ocurrió (ej. Laureles, Provenza, WhatsApp) */
  location?: string;
  /** Hecho objetivo extraído de lo que sucedió */
  factSummary: string;
  /** Qué conversaron o compartieron */
  sharedTopic?: string;
  /** Cómo se sintió el usuario */
  userFeeling: string;
  emotionalWellbeingScore: number; // 1-10
  /** Quién tomó la iniciativa */
  initiative: InitiativeSide;
  /** Percepción o interpretación personal, separada del hecho */
  perceptionNote?: string;
  /** Dato relevante a recordar */
  rememberDetail?: string;
  /** Contexto transversal (energía/ánimo general del día) */
  linkedEnergySnapshot?: string;
  sourceQuote?: string;
  origin?: RecordOrigin;
}

export interface RelationshipPerson {
  id: string;
  name: string;
  aliases?: string[];
  /** Categoría personal (ej. Kaleido, Chat, Tinder, Amistad, Familia...) */
  kind: RelationshipKind;
  /** Naturaleza o tipo de vínculo (ej. Amistad, Conociéndose, Vínculo afectivo...) */
  bondNature?: string;
  importantNotes: string[];
  evolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

/** Metadatos ligeros de conexión con Google Sheets (sin tokens OAuth). */
export interface SheetsConnectionMetadata {
  spreadsheetId: string;
  title: string;
  sheetName: string;
  sheetNames: string[];
  authorizedLiveSync: boolean;
  lastSyncedAt?: string;
}

export interface SupabaseAuthUser {
  id: string;
  email: string;
  name?: string;
}

export type CloudSyncStatus =
  | 'local'
  | 'hydrating'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error';

export interface CloudSyncState {
  status: CloudSyncStatus;
  lastSyncedAt: string | null;
  lastError: string | null;
  pendingChanges: boolean;
}


