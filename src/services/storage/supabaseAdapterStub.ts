import { BalanceEntityKey } from './types';

/**
 * Blueprint preparado para conectar Supabase sin reescribir módulos ni vistas.
 *
 * Mapeo 1-a-1 entre las entidades de Balance OS y las futuras tablas Postgres (con RLS por user_id):
 */
export const SUPABASE_TABLE_MAP: Record<BalanceEntityKey, string> = {
  preferences: 'user_profiles',
  energy: 'daily_energy_states',
  hasWellbeingCheckIn: 'daily_energy_states',
  lastCheckInDateKey: 'daily_energy_states',
  spaces: 'life_spaces',
  intentions: 'daily_intentions',
  commitments: 'commitments',
  evolution: 'evolution_points',
  diary: 'diary_entries',
  goals: 'personal_goals',
  conversations: 'conversations',
  aiMemories: 'ai_memories',
  movements: 'finance_movements',
  financeAccounts: 'finance_accounts',
  financeDebts: 'finance_debts',
  customFinanceCategories: 'finance_categories',
  categorySpaceOverrides: 'finance_categories',
  paymentMethods: 'user_profiles',
  sheetsConnection: 'user_profiles',
  library: 'library_entries',
  activity: 'activity_logs',
  relationshipPeople: 'relationship_people',
  relationshipInteractions: 'relationship_interactions',
  relationshipCategories: 'user_profiles',
};

export interface SupabaseIntegrationConfig {
  /** Variables públicas esperadas en entorno (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) */
  urlEnvVar: 'VITE_SUPABASE_URL';
  anonKeyEnvVar: 'VITE_SUPABASE_ANON_KEY';
  /** Endpoint futuro en servidor para llamadas seguras a la IA sin exponer API keys en cliente */
  aiBackendRoute: '/api/ai/chat';
}

export const FUTURE_SUPABASE_CONFIG: SupabaseIntegrationConfig = {
  urlEnvVar: 'VITE_SUPABASE_URL',
  anonKeyEnvVar: 'VITE_SUPABASE_ANON_KEY',
  aiBackendRoute: '/api/ai/chat',
};
