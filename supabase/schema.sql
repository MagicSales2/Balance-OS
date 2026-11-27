-- ============================================================================
-- BALANCE OS — Esquema PostgreSQL para Supabase (RLS estricto por user_id)
-- Ejecutar en el SQL Editor del proyecto Supabase antes de iniciar sesión.
-- ============================================================================

-- 1. Función reutilizable para actualizar updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 2. Perfil, preferencias, privacidad y metadatos ligeros por usuario
CREATE TABLE IF NOT EXISTS public.user_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  city TEXT DEFAULT 'Medellín, Colombia',
  role TEXT DEFAULT '',
  personal_motto TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'COP' CHECK (currency IN ('COP', 'USD', 'EUR')),
  week_start TEXT NOT NULL DEFAULT 'Lunes' CHECK (week_start IN ('Lunes', 'Domingo')),
  morning_check_in BOOLEAN NOT NULL DEFAULT TRUE,
  weekly_digest BOOLEAN NOT NULL DEFAULT TRUE,
  gentle_reminders BOOLEAN NOT NULL DEFAULT TRUE,
  ai_tone TEXT NOT NULL DEFAULT 'Cercano y reflexivo'
    CHECK (ai_tone IN ('Cercano y reflexivo', 'Directo y sereno', 'Estructurado y breve')),
  privacy JSONB NOT NULL DEFAULT '{
    "allowAiMemory": true,
    "allowAutoDiary": true,
    "allowRelationalMemory": true,
    "allowFinancialCapture": true,
    "includeWellbeingContext": true
  }'::jsonb,
  payment_methods JSONB NOT NULL DEFAULT '["Bancolombia","Nequi","Daviplata","Nu","Efectivo","Tarjeta de crédito","Caja Magia Pastelera"]'::jsonb,
  relationship_categories JSONB NOT NULL DEFAULT '["Amistad","Familia","Trabajo","Pareja"]'::jsonb,
  -- Solo metadatos de conexión de Google Sheets (spreadsheetId, sheetName, etc.). NUNCA tokens OAuth.
  sheets_connection JSONB DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Crear perfil automáticamente al registrarse en Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_profiles (user_id, email, name)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'name', '')
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Espacios de vida
CREATE TABLE IF NOT EXISTS public.life_spaces (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  slug TEXT,
  name TEXT NOT NULL,
  intention TEXT NOT NULL DEFAULT '',
  rhythm TEXT NOT NULL DEFAULT 'Activo'
    CHECK (rhythm IN ('En foco', 'En calma', 'Activo', 'En pausa consciente')),
  tone TEXT NOT NULL DEFAULT 'petrol'
    CHECK (tone IN ('petrol', 'sage', 'lavender', 'slate', 'sand')),
  icon_name TEXT NOT NULL DEFAULT 'Compass',
  objectives JSONB NOT NULL DEFAULT '[]'::jsonb,
  active_notes INTEGER NOT NULL DEFAULT 0,
  weekly_focus_share INTEGER NOT NULL DEFAULT 0,
  visible BOOLEAN NOT NULL DEFAULT TRUE,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

-- 4. Estado diario de energía y check-in
CREATE TABLE IF NOT EXISTS public.daily_energy_states (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date_key TEXT NOT NULL, -- YYYY-MM-DD
  physical SMALLINT NOT NULL DEFAULT 0 CHECK (physical BETWEEN 0 AND 5),
  mental SMALLINT NOT NULL DEFAULT 0 CHECK (mental BETWEEN 0 AND 5),
  emotional_label TEXT NOT NULL DEFAULT 'Neutral',
  emotional_options JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_mood_text TEXT NOT NULL DEFAULT '',
  has_checkin BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, date_key)
);

-- 5. Intenciones / pendientes diarios
CREATE TABLE IF NOT EXISTS public.daily_intentions (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  title TEXT NOT NULL,
  space_id TEXT,
  space_name TEXT NOT NULL,
  time_window TEXT NOT NULL DEFAULT 'Hoy',
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  is_suggested_initial BOOLEAN NOT NULL DEFAULT FALSE,
  cognitive_load TEXT CHECK (cognitive_load IN ('suave', 'medio', 'alto')),
  physical_load TEXT CHECK (physical_load IN ('suave', 'medio', 'alto')),
  steps JSONB DEFAULT NULL,
  is_rest BOOLEAN NOT NULL DEFAULT FALSE,
  postponed_to TEXT,
  origin TEXT NOT NULL DEFAULT 'manual'
    CHECK (origin IN ('manual', 'conversacional', 'ia', 'importado')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (user_id, space_id)
    REFERENCES public.life_spaces(user_id, id) ON DELETE SET NULL
);

-- 6. Compromisos de agenda (Planificación)
CREATE TABLE IF NOT EXISTS public.commitments (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  title TEXT NOT NULL,
  space_id TEXT,
  space_name TEXT NOT NULL,
  day_index SMALLINT NOT NULL CHECK (day_index BETWEEN 0 AND 6),
  date_label TEXT NOT NULL,
  start_time TEXT NOT NULL,
  duration TEXT NOT NULL DEFAULT '45 min',
  kind TEXT NOT NULL DEFAULT 'Enfoque'
    CHECK (kind IN ('Enfoque', 'Encuentro', 'Bienestar', 'Gestión')),
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (user_id, space_id)
    REFERENCES public.life_spaces(user_id, id) ON DELETE SET NULL
);

-- 7. Objetivos personales
CREATE TABLE IF NOT EXISTS public.personal_goals (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'Personal',
  space_id TEXT,
  space_name TEXT NOT NULL,
  target_date DATE,
  priority TEXT NOT NULL DEFAULT 'media' CHECK (priority IN ('alta', 'media', 'baja')),
  status TEXT NOT NULL DEFAULT 'en_progreso'
    CHECK (status IN ('pendiente', 'en_progreso', 'pausado', 'completado')),
  progress SMALLINT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  origin TEXT NOT NULL DEFAULT 'manual'
    CHECK (origin IN ('manual', 'conversacional', 'ia', 'importado')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (user_id, space_id)
    REFERENCES public.life_spaces(user_id, id) ON DELETE SET NULL
);

-- 8. Evolución emocional y energética
CREATE TABLE IF NOT EXISTS public.evolution_points (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  date_key TEXT,
  date_label TEXT NOT NULL,
  full_date TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  physical SMALLINT NOT NULL CHECK (physical BETWEEN 1 AND 10),
  mental SMALLINT NOT NULL CHECK (mental BETWEEN 1 AND 10),
  calm SMALLINT NOT NULL CHECK (calm BETWEEN 1 AND 10),
  mood TEXT,
  custom_mood_text TEXT,
  mood_score NUMERIC(4,2),
  reflection TEXT NOT NULL DEFAULT '',
  context_note TEXT,
  completed_tasks_snapshot INTEGER,
  source TEXT CHECK (source IN ('checkin_inicio', 'registro_evolucion')),
  PRIMARY KEY (user_id, id)
);

-- 9. Registros del diario
CREATE TABLE IF NOT EXISTS public.diary_entries (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  date_key TEXT NOT NULL,
  date_label TEXT NOT NULL,
  updated_at_label TEXT NOT NULL,
  summary TEXT NOT NULL,
  highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  chat_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  mood_label TEXT,
  energy_note TEXT,
  productivity_note TEXT,
  weak_area_note TEXT,
  personal_note TEXT,
  ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
  origin TEXT NOT NULL DEFAULT 'manual'
    CHECK (origin IN ('manual', 'conversacional', 'ia', 'importado')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

-- 10. Conversaciones (Inicio)
CREATE TABLE IF NOT EXISTS public.conversations (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  sender TEXT NOT NULL CHECK (sender IN ('user', 'assistant')),
  text TEXT NOT NULL,
  proactive_question TEXT,
  captured_signals JSONB DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

-- 11. Memorias e insights de IA
CREATE TABLE IF NOT EXISTS public.ai_memories (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL
    CHECK (category IN ('patron', 'preferencia', 'insight', 'hecho', 'estrategia')),
  space_name TEXT NOT NULL,
  origin TEXT NOT NULL DEFAULT 'manual'
    CHECK (origin IN ('manual', 'conversacional', 'ia', 'importado')),
  created_at_label TEXT NOT NULL DEFAULT '',
  updated_at_label TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

-- 12. Finanzas: categorías, cuentas, deudas y movimientos
CREATE TABLE IF NOT EXISTS public.finance_categories (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  linked_space_name TEXT NOT NULL,
  tone TEXT NOT NULL DEFAULT 'petrol'
    CHECK (tone IN ('petrol', 'sage', 'lavender', 'slate', 'sand')),
  is_custom BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, name)
);

CREATE TABLE IF NOT EXISTS public.finance_accounts (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  balance NUMERIC(14,2) NOT NULL DEFAULT 0,
  savings_start NUMERIC(14,2) NOT NULL DEFAULT 0,
  kind TEXT NOT NULL DEFAULT 'banco'
    CHECK (kind IN ('banco', 'billetera', 'efectivo', 'ahorro')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS public.finance_debts (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  total_owed NUMERIC(14,2) NOT NULL DEFAULT 0,
  monthly_payment NUMERIC(14,2) NOT NULL DEFAULT 0,
  due_day TEXT DEFAULT '',
  linked_space_name TEXT NOT NULL DEFAULT 'Finanzas',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS public.finance_movements (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  concept TEXT NOT NULL,
  category TEXT NOT NULL,
  movement_date TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0),
  type TEXT NOT NULL CHECK (type IN ('ingreso', 'gasto')),
  space_name TEXT NOT NULL,
  payment_method TEXT DEFAULT 'Sin definir',
  origin TEXT NOT NULL DEFAULT 'manual'
    CHECK (origin IN ('manual', 'conversacional', 'ia', 'importado')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

-- 13. Biblioteca personal y registro de actividad
CREATE TABLE IF NOT EXISTS public.library_entries (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Idea', 'Nota', 'Reflexión', 'Recurso')),
  space_name TEXT NOT NULL,
  updated_at_label TEXT NOT NULL,
  content TEXT NOT NULL,
  origin TEXT NOT NULL DEFAULT 'manual'
    CHECK (origin IN ('manual', 'conversacional', 'ia', 'importado')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  description TEXT NOT NULL,
  space_name TEXT NOT NULL,
  time_label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

-- 14. Relaciones: personas y acontecimientos relacionales
CREATE TABLE IF NOT EXISTS public.relationship_people (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  kind TEXT NOT NULL DEFAULT 'Amistad',
  bond_nature TEXT,
  important_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  evolution_note TEXT,
  created_at_label TEXT NOT NULL DEFAULT '',
  updated_at_label TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS public.relationship_interactions (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  person_id TEXT NOT NULL,
  date_key TEXT NOT NULL,
  date_label TEXT NOT NULL,
  full_date TEXT NOT NULL,
  type TEXT NOT NULL
    CHECK (type IN ('encuentro', 'conversacion', 'plan', 'discusion', 'experiencia', 'mensaje')),
  activity TEXT,
  location TEXT,
  fact_summary TEXT NOT NULL,
  shared_topic TEXT,
  user_feeling TEXT NOT NULL,
  emotional_wellbeing_score SMALLINT NOT NULL CHECK (emotional_wellbeing_score BETWEEN 1 AND 10),
  initiative TEXT NOT NULL DEFAULT 'no_especificada'
    CHECK (initiative IN ('yo', 'otra_persona', 'mutua', 'no_especificada')),
  perception_note TEXT,
  remember_detail TEXT,
  linked_energy_snapshot TEXT,
  source_quote TEXT,
  origin TEXT NOT NULL DEFAULT 'manual'
    CHECK (origin IN ('manual', 'conversacional', 'ia', 'importado')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (user_id, person_id)
    REFERENCES public.relationship_people(user_id, id) ON DELETE CASCADE
);

-- ============================================================================
-- TRIGGERS DE updated_at
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'user_profiles',
    'life_spaces',
    'daily_energy_states',
    'daily_intentions',
    'commitments',
    'personal_goals',
    'diary_entries',
    'ai_memories',
    'finance_categories',
    'finance_accounts',
    'finance_debts',
    'finance_movements',
    'library_entries',
    'relationship_people',
    'relationship_interactions'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I;', 'trg_' || tbl || '_updated_at', tbl);
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      'trg_' || tbl || '_updated_at', tbl
    );
  END LOOP;
END;
$$;

-- ============================================================================
-- ÍNDICES RECOMENDADOS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_life_spaces_order ON public.life_spaces (user_id, archived, sort_order);
CREATE INDEX IF NOT EXISTS idx_intentions_space ON public.daily_intentions (user_id, space_id, completed);
CREATE INDEX IF NOT EXISTS idx_commitments_day ON public.commitments (user_id, day_index, start_time);
CREATE INDEX IF NOT EXISTS idx_goals_status ON public.personal_goals (user_id, status, priority);
CREATE INDEX IF NOT EXISTS idx_goals_space ON public.personal_goals (user_id, space_id);
CREATE INDEX IF NOT EXISTS idx_evolution_date ON public.evolution_points (user_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_diary_date ON public.diary_entries (user_id, date_key DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_created ON public.conversations (user_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_ai_memories_origin ON public.ai_memories (user_id, origin, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_movements_created ON public.finance_movements (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_movements_type ON public.finance_movements (user_id, type, space_name);
CREATE INDEX IF NOT EXISTS idx_library_cat ON public.library_entries (user_id, category, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_created ON public.activity_logs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rel_interactions_person ON public.relationship_interactions (user_id, person_id, date_key DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) ESTRICTO POR USUARIO
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'user_profiles',
    'life_spaces',
    'daily_energy_states',
    'daily_intentions',
    'commitments',
    'personal_goals',
    'evolution_points',
    'diary_entries',
    'conversations',
    'ai_memories',
    'finance_categories',
    'finance_accounts',
    'finance_debts',
    'finance_movements',
    'library_entries',
    'activity_logs',
    'relationship_people',
    'relationship_interactions'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', tbl || '_select_own', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', tbl || '_insert_own', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', tbl || '_update_own', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', tbl || '_delete_own', tbl);

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);',
      tbl || '_select_own', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);',
      tbl || '_insert_own', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);',
      tbl || '_update_own', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);',
      tbl || '_delete_own', tbl
    );
  END LOOP;
END;
$$;
