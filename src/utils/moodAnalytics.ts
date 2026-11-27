import {
  DailyIntention,
  EnergyState,
  EvolutionPoint,
  LifeSpace,
  MoodOption,
  UserPreferences,
} from '../types/balance';

export const ALL_MOOD_OPTIONS: MoodOption[] = [
  'Muy bien',
  'Bien',
  'Neutral',
  'Algo desanimado',
  'Triste',
  'Estresado',
  'Ansioso',
  'Frustrado',
  'Cansado',
  'Otro',
];

export type MoodCategory = 'positivo' | 'neutral' | 'tenso' | 'bajo';

export interface MoodDistributionItem {
  label: string;
  mood: MoodOption;
  count: number;
  percentage: number;
  category: MoodCategory;
}

export interface MoodPatternInsight {
  id: string;
  title: string;
  detail: string;
  kind: 'patron' | 'meta' | 'cuidado';
}

export interface MoodAnalysisResult {
  totalEntries: number;
  avgPhysical: number | null;
  avgMental: number | null;
  avgCalm: number | null;
  avgMoodScore: number | null;
  predominantMood: MoodDistributionItem | null;
  distribution: MoodDistributionItem[];
  recentTrend: 'mejorando' | 'estable' | 'en_tension' | 'insuficiente';
  recentTrendLabel: string;
  lowEnergyHeavyMoodRatio: number | null;
  heavyStreakCount: number;
  patterns: MoodPatternInsight[];
  recommendedActions: string[];
}

const POSITIVE_CUSTOM_KEYWORDS = [
  'bien',
  'tranquil',
  'calma',
  'seren',
  'motiv',
  'feliz',
  'content',
  'enfoc',
  'entusiasm',
  'agradec',
  'alivi',
  'inspir',
];

const TENSE_CUSTOM_KEYWORDS = [
  'estr',
  'ansie',
  'ansios',
  'nervi',
  'abrum',
  'satur',
  'frustr',
  'irrita',
  'enoj',
  'rabia',
  'preocup',
  'tensi',
  'presion',
];

const LOW_CUSTOM_KEYWORDS = [
  'trist',
  'desanim',
  'agot',
  'cans',
  'vacio',
  'vacío',
  'baj',
  'solo',
  'apagad',
  'sin ganas',
  'mal',
  'melancol',
  'deprim',
];

export function getMoodScore(mood?: MoodOption, customText?: string): number {
  if (!mood) return 6;
  switch (mood) {
    case 'Muy bien':
      return 9.5;
    case 'Bien':
      return 8;
    case 'Neutral':
      return 6;
    case 'Cansado':
      return 4.5;
    case 'Algo desanimado':
      return 4;
    case 'Frustrado':
      return 3.5;
    case 'Estresado':
      return 3;
    case 'Ansioso':
      return 3;
    case 'Triste':
      return 2.5;
    case 'Otro': {
      const q = (customText ?? '').toLowerCase().trim();
      if (!q) return 5.5;
      if (POSITIVE_CUSTOM_KEYWORDS.some((k) => q.includes(k))) return 8;
      if (LOW_CUSTOM_KEYWORDS.some((k) => q.includes(k))) return 3.2;
      if (TENSE_CUSTOM_KEYWORDS.some((k) => q.includes(k))) return 3.5;
      return 5.5;
    }
  }
}

export function getMoodCategory(mood?: MoodOption, customText?: string): MoodCategory {
  if (!mood || mood === 'Neutral') return 'neutral';
  if (mood === 'Muy bien' || mood === 'Bien') return 'positivo';
  if (mood === 'Estresado' || mood === 'Ansioso' || mood === 'Frustrado') return 'tenso';
  if (mood === 'Triste' || mood === 'Algo desanimado' || mood === 'Cansado') return 'bajo';

  const q = (customText ?? '').toLowerCase().trim();
  if (POSITIVE_CUSTOM_KEYWORDS.some((k) => q.includes(k))) return 'positivo';
  if (TENSE_CUSTOM_KEYWORDS.some((k) => q.includes(k))) return 'tenso';
  if (LOW_CUSTOM_KEYWORDS.some((k) => q.includes(k))) return 'bajo';
  return 'neutral';
}

export function getMoodDisplayLabel(mood?: MoodOption, customText?: string): string {
  if (!mood) return 'Sin etiqueta';
  if (mood === 'Otro' && customText?.trim()) {
    return `Otro (${customText.trim()})`;
  }
  return mood;
}

export function getMoodToneStyles(category: MoodCategory): {
  text: string;
  bg: string;
  bar: string;
} {
  switch (category) {
    case 'positivo':
      return { text: 'text-[#5E8371]', bg: 'bg-[#EEF4F0]', bar: 'bg-[#5E8371]' };
    case 'tenso':
      return { text: 'text-[#A66A3E]', bg: 'bg-[#F8F1EB]', bar: 'bg-[#C07A4B]' };
    case 'bajo':
      return { text: 'text-[#7D71A8]', bg: 'bg-[#F3F1F8]', bar: 'bg-[#7D71A8]' };
    default:
      return { text: 'text-[#52687A]', bg: 'bg-[#F0F3F6]', bar: 'bg-[#6A7B8E]' };
  }
}

export function formatCurrentDateMeta(date = new Date()) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const dateKey = `${yyyy}-${mm}-${dd}`;

  const shortMonth = date
    .toLocaleDateString('es-CO', { month: 'short' })
    .replace('.', '');
  const dateLabel = `${date.getDate()} ${shortMonth}`;

  const weekday = date.toLocaleDateString('es-CO', { weekday: 'long' });
  const longDate = date.toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const timeStr = date.toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const capitalizedWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  const fullDate = `${capitalizedWeekday} ${longDate} · ${timeStr}`;

  return {
    dateKey,
    dateLabel,
    fullDate,
    headerDateLabel: `${capitalizedWeekday}, ${longDate}`,
    timestamp: date.toISOString(),
  };
}

export function buildMoodDailySuggestion(params: {
  energy: EnergyState;
  hasWellbeingCheckIn: boolean;
  evolution: EvolutionPoint[];
  intentions: DailyIntention[];
}): string {
  const { energy, hasWellbeingCheckIn, evolution, intentions } = params;
  const pendingCount = intentions.filter((i) => !i.completed && !i.postponedTo).length;

  if (!hasWellbeingCheckIn) {
    return 'Registra cómo está tu energía y tu estado de ánimo para adaptar tus pendientes sin exigirte de más.';
  }

  const mood = energy.emotionalLabel;
  const custom = energy.customMoodText.trim();
  const lowPhysicalOrMental =
    (energy.physical > 0 && energy.physical <= 2) ||
    (energy.mental > 0 && energy.mental <= 2);

  const recentHeavyCount = evolution
    .slice(-3)
    .filter((p) => {
      const cat = getMoodCategory(p.mood, p.customMoodText);
      return cat === 'tenso' || cat === 'bajo';
    }).length;

  if (mood === 'Ansioso') {
    return 'Hoy registraste ansiedad. Baja el ruido, elige una sola acción concreta de 20 minutos y evita abrir varios frentes a la vez.';
  }
  if (mood === 'Estresado') {
    return recentHeavyCount >= 2
      ? 'Llevas varios registros con tensión. Acota Magia Pastelera solo a lo imprescindible hoy y protege un bloque real de descarga.'
      : 'Hoy hay estrés en el cuerpo. Resuelve un único tema prioritario de Magia Pastelera y deja el resto para mañana.';
  }
  if (mood === 'Triste' || mood === 'Algo desanimado') {
    return 'Hoy tu ánimo está sensible. No te exijas un día perfecto: elige un paso muy pequeño y date espacio para cuidarte sin culpa.';
  }
  if (mood === 'Frustrado') {
    return 'Cuando hay frustración, cambiar de frente ayuda. Cierra un avance breve y concreto o cambia a una tarea ligera que te devuelva tracción.';
  }
  if (mood === 'Cansado' || lowPhysicalOrMental) {
    return 'Tu energía está baja hoy. Protege tu descanso, reduce la lista a un único bloque ligero y evita tareas pesadas.';
  }
  if (mood === 'Muy bien' || mood === 'Bien') {
    return pendingCount > 0
      ? 'Tu estado de ánimo acompaña bien hoy. Aprovecha esta claridad para avanzar en un proyecto digital o automatizar algo clave en Magia Pastelera.'
      : 'Buen momento emocional hoy. Puedes usar esta claridad para avanzar en una meta personal o disfrutar tiempo libre sin pendientes.';
  }
  if (mood === 'Otro' && custom) {
    const cat = getMoodCategory(mood, custom);
    if (cat === 'tenso' || cat === 'bajo') {
      return `Registraste sentirte "${custom}". Adapta tus pendientes a un ritmo suave y deja solo lo esencial para hoy.`;
    }
    if (cat === 'positivo') {
      return `Registraste sentirte "${custom}". Buen punto de partida para avanzar con foco en tus metas de hoy.`;
    }
    return `Registraste sentirte "${custom}". Cuéntame abajo cómo prefieres acomodar tu jornada.`;
  }

  return 'Elige un pendiente inicial de Magia Pastelera o un avance en tus proyectos sin que el trabajo consuma toda tu tarde.';
}

export function analyzeMoodPatterns(
  points: EvolutionPoint[],
  intentions: DailyIntention[],
  spaces: LifeSpace[]
): MoodAnalysisResult {
  const totalEntries = points.length;

  if (totalEntries === 0) {
    return {
      totalEntries: 0,
      avgPhysical: null,
      avgMental: null,
      avgCalm: null,
      avgMoodScore: null,
      predominantMood: null,
      distribution: [],
      recentTrend: 'insuficiente',
      recentTrendLabel: 'Aún no hay registros suficientes para detectar tendencias.',
      lowEnergyHeavyMoodRatio: null,
      heavyStreakCount: 0,
      patterns: [],
      recommendedActions: [
        'Registra tu estado de ánimo desde Inicio o Mi evolución durante algunos días para empezar a detectar patrones reales.',
      ],
    };
  }

  const normalized = points.map((p) => {
    const mood: MoodOption = p.mood ?? 'Neutral';
    const score = p.moodScore ?? getMoodScore(mood, p.customMoodText);
    const category = getMoodCategory(mood, p.customMoodText);
    return { ...p, mood, moodScore: score, category };
  });

  const avgPhysical =
    normalized.reduce((acc, p) => acc + p.physical, 0) / totalEntries;
  const avgMental =
    normalized.reduce((acc, p) => acc + p.mental, 0) / totalEntries;
  const avgCalm = normalized.reduce((acc, p) => acc + p.calm, 0) / totalEntries;
  const avgMoodScore =
    normalized.reduce((acc, p) => acc + p.moodScore, 0) / totalEntries;

  // Mood distribution
  const counts = new Map<
    string,
    { mood: MoodOption; label: string; count: number; category: MoodCategory }
  >();
  normalized.forEach((p) => {
    const key = p.mood;
    const prev = counts.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      counts.set(key, {
        mood: p.mood,
        label: p.mood,
        count: 1,
        category: p.category,
      });
    }
  });

  const distribution: MoodDistributionItem[] = Array.from(counts.values())
    .sort((a, b) => b.count - a.count)
    .map((item) => ({
      ...item,
      percentage: Math.round((item.count / totalEntries) * 100),
    }));

  const predominantMood = distribution[0] ?? null;

  // Heavy streak from most recent backwards
  let heavyStreakCount = 0;
  for (let i = normalized.length - 1; i >= 0; i--) {
    const c = normalized[i].category;
    if (c === 'tenso' || c === 'bajo') {
      heavyStreakCount += 1;
    } else {
      break;
    }
  }

  // Recent trend
  let recentTrend: MoodAnalysisResult['recentTrend'] = 'insuficiente';
  let recentTrendLabel = 'Con 2 o más registros verás cómo evoluciona tu tendencia.';
  if (totalEntries >= 2) {
    const split = Math.max(1, Math.floor(totalEntries / 2));
    const earlier = normalized.slice(0, split);
    const recent = normalized.slice(split);
    const earlierAvg =
      earlier.reduce((acc, p) => acc + p.moodScore, 0) / earlier.length;
    const recentAvg =
      recent.reduce((acc, p) => acc + p.moodScore, 0) / recent.length;
    const delta = recentAvg - earlierAvg;

    if (delta >= 0.9) {
      recentTrend = 'mejorando';
      recentTrendLabel = 'Tu bienestar emocional muestra una mejora en los registros recientes.';
    } else if (delta <= -0.9 || heavyStreakCount >= 3) {
      recentTrend = 'en_tension';
      recentTrendLabel =
        'Los registros recientes muestran mayor tensión o cansancio emocional.';
    } else {
      recentTrend = 'estable';
      recentTrendLabel = 'Tu estado de ánimo se mantiene relativamente estable.';
    }
  }

  // Correlation: low energy vs tense/low mood
  const heavyPoints = normalized.filter(
    (p) => p.category === 'tenso' || p.category === 'bajo'
  );
  const lowEnergyAndHeavy = heavyPoints.filter(
    (p) => p.physical <= 5 || p.mental <= 5
  ).length;
  const lowEnergyHeavyMoodRatio =
    heavyPoints.length > 0
      ? Math.round((lowEnergyAndHeavy / heavyPoints.length) * 100)
      : null;

  const patterns: MoodPatternInsight[] = [];
  const recommendedActions: string[] = [];

  if (predominantMood) {
    patterns.push({
      id: 'pat-predominant',
      title: `Estado más frecuente: ${predominantMood.label}`,
      detail: `Aparece en ${predominantMood.count} de ${totalEntries} registro(s) (${predominantMood.percentage}%), con un bienestar anímico promedio de ${avgMoodScore.toFixed(1)}/10.`,
      kind: 'patron',
    });
  }

  if (lowEnergyHeavyMoodRatio !== null && heavyPoints.length >= 2) {
    patterns.push({
      id: 'pat-energy-link',
      title: 'Relación entre energía y estado de ánimo',
      detail:
        lowEnergyHeavyMoodRatio >= 60
          ? `En el ${lowEnergyHeavyMoodRatio}% de los momentos de tensión o ánimo bajo, tu energía física o mental también estaba en 5/10 o menos. Cuidar el descanso y pausas cortas tiene impacto directo en cómo te sientes.`
          : `Varios momentos de tensión o ánimo bajo aparecieron incluso con energía moderada o alta, lo que sugiere carga mental o factores externos más que solo cansancio físico.`,
      kind: 'patron',
    });
  }

  const tenseCount = normalized.filter((p) => p.category === 'tenso').length;
  const lowCount = normalized.filter((p) => p.category === 'bajo').length;
  const positiveCount = normalized.filter((p) => p.category === 'positivo').length;

  const activeWorkPending = intentions.filter(
    (i) => !i.completed && i.spaceId === 'trabajo'
  ).length;
  const projectsSpace = spaces.find((s) => s.id === 'proyectos' && !s.archived);

  if (tenseCount >= 2 || (totalEntries === 1 && normalized[0].category === 'tenso')) {
    patterns.push({
      id: 'pat-goals-tension',
      title: 'Impacto en tus metas y carga operativa',
      detail:
        activeWorkPending > 0
          ? `Cuando aparece estrés, ansiedad o frustración, intentar resolver ${activeWorkPending} frentes de Magia Pastelera a la vez aumenta la fricción. Acotar a un solo bloque corto protege tu avance.`
          : 'En momentos de tensión conviene reducir decisiones abiertas y trabajar por bloques cortos con cierre definido.',
      kind: 'meta',
    });
    recommendedActions.push(
      'Usa "Reorganizar mi día" cuando sientas estrés o ansiedad para dejar 1 solo bloque prioritario y aplazar el resto sin culpa.'
    );
  }

  if (positiveCount >= 1) {
    patterns.push({
      id: 'pat-goals-positive',
      title: 'Ventanas de mejor impulso para tus objetivos',
      detail: projectsSpace
        ? `Tus momentos de ánimo "Bien" o "Muy bien" (${positiveCount} registro(s)) son la mejor ventana para avanzar en ${projectsSpace.name} y automatizaciones que reduzcan tu carga diaria.`
        : `Has registrado ${positiveCount} momento(s) con buen ánimo; aprovechar esas ventanas para tareas estratégicas acelera tus metas.`,
      kind: 'meta',
    });
    recommendedActions.push(
      'En días de buen ánimo y claridad mental, reserva el primer bloque para proyectos digitales o automatizaciones antes de atender tareas operativas.'
    );
  }

  if (heavyStreakCount >= 3 || lowCount >= 3) {
    patterns.push({
      id: 'pat-care-alert',
      title: 'Señal de cuidado y acompañamiento',
      detail:
        'Se observan varios registros seguidos con ánimo bajo, tristeza, ansiedad o estrés persistente. Además de bajar la exigencia diaria, puedes exportar este historial estructurado para revisarlo con tu psicólogo o psiquiatra.',
      kind: 'cuidado',
    });
    recommendedActions.push(
      'Descarga o copia el "Resumen para especialista" si deseas llevar esta cronología a tu consulta psicológica o psiquiátrica.'
    );
  } else if (recommendedActions.length < 2) {
    recommendedActions.push(
      'Añade una nota breve sobre qué detonó o mejoró tu ánimo en cada registro; esa información es muy valiosa para la IA y para cualquier acompañamiento profesional.'
    );
  }

  if (avgPhysical < 5.5) {
    recommendedActions.push(
      'Tu energía física promedio está por debajo de 5.5/10: priorizar sueño, movimiento suave y pausas cortas puede estabilizar tu ánimo.'
    );
  }

  return {
    totalEntries,
    avgPhysical,
    avgMental,
    avgCalm,
    avgMoodScore,
    predominantMood,
    distribution,
    recentTrend,
    recentTrendLabel,
    lowEnergyHeavyMoodRatio,
    heavyStreakCount,
    patterns: patterns.slice(0, 4),
    recommendedActions: recommendedActions.slice(0, 3),
  };
}

export function buildClinicalSummaryReport(params: {
  points: EvolutionPoint[];
  preferences: UserPreferences;
  spaces: LifeSpace[];
  intentions: DailyIntention[];
}): string {
  const { points, preferences, spaces, intentions } = params;
  const analysis = analyzeMoodPatterns(points, intentions, spaces);
  const nowMeta = formatCurrentDateMeta();

  const lines: string[] = [];
  lines.push('BALANCE OS — RESUMEN DE SEGUIMIENTO EMOCIONAL Y ENERGÍA');
  lines.push('Documento de autoobservación personal como apoyo para consulta psicológica o psiquiátrica.');
  lines.push('Nota: Este reporte reúne únicamente registros ingresados por el usuario y no constituye un diagnóstico clínico.');
  lines.push('------------------------------------------------------------');
  lines.push(`Fecha de generación: ${nowMeta.fullDate}`);
  if (preferences.name.trim()) {
    lines.push(`Usuario: ${preferences.name.trim()}`);
  }
  if (preferences.city) {
    lines.push(`Ubicación: ${preferences.city}`);
  }
  lines.push(`Total de registros analizados: ${analysis.totalEntries}`);

  if (points.length > 0) {
    const first = points[0];
    const last = points[points.length - 1];
    lines.push(`Rango cubierto: ${first.fullDate} → ${last.fullDate}`);
  }

  lines.push('');
  lines.push('1. MÉTRICAS PROMEDIO (ESCALA 1 A 10)');
  lines.push(
    `- Bienestar anímico promedio: ${analysis.avgMoodScore !== null ? analysis.avgMoodScore.toFixed(1) : '—'} / 10`
  );
  lines.push(
    `- Energía física promedio: ${analysis.avgPhysical !== null ? analysis.avgPhysical.toFixed(1) : '—'} / 10`
  );
  lines.push(
    `- Energía mental promedio: ${analysis.avgMental !== null ? analysis.avgMental.toFixed(1) : '—'} / 10`
  );
  lines.push(
    `- Calma emocional promedio: ${analysis.avgCalm !== null ? analysis.avgCalm.toFixed(1) : '—'} / 10`
  );
  lines.push(`- Tendencia reciente: ${analysis.recentTrendLabel}`);

  lines.push('');
  lines.push('2. DISTRIBUCIÓN DE ESTADOS DE ÁNIMO REGISTRADOS');
  if (analysis.distribution.length === 0) {
    lines.push('- Sin registros todavía.');
  } else {
    analysis.distribution.forEach((item) => {
      lines.push(`- ${item.label}: ${item.count} registro(s) (${item.percentage}%)`);
    });
  }

  const customMoodEntries = points.filter(
    (p) => p.mood === 'Otro' && p.customMoodText?.trim()
  );
  if (customMoodEntries.length > 0) {
    lines.push('');
    lines.push('Descripciones propias registradas en "Otro":');
    customMoodEntries.forEach((p) => {
      lines.push(`- [${p.fullDate}] "${p.customMoodText?.trim()}"`);
    });
  }

  lines.push('');
  lines.push('3. PATRONES OBSERVADOS');
  if (analysis.patterns.length === 0) {
    lines.push('- Aún se requieren más registros para identificar patrones.');
  } else {
    analysis.patterns.forEach((pat) => {
      lines.push(`- ${pat.title}: ${pat.detail}`);
    });
  }

  lines.push('');
  lines.push('4. CRONOLOGÍA DE REGISTROS (DEL MÁS RECIENTE AL MÁS ANTIGUO)');
  if (points.length === 0) {
    lines.push('- Sin entradas en la bitácora.');
  } else {
    [...points].reverse().forEach((p) => {
      const moodText = getMoodDisplayLabel(p.mood, p.customMoodText);
      const score = (p.moodScore ?? getMoodScore(p.mood, p.customMoodText)).toFixed(1);
      lines.push(
        `• ${p.fullDate} | Ánimo: ${moodText} (${score}/10) | Física: ${p.physical}/10 | Mental: ${p.mental}/10 | Calma: ${p.calm}/10`
      );
      if (p.contextNote?.trim()) {
        lines.push(`  Contexto / detonante: ${p.contextNote.trim()}`);
      }
      if (p.reflection?.trim() && p.reflection !== 'Registro guardado en tu bitácora.') {
        lines.push(`  Nota: ${p.reflection.trim()}`);
      }
    });
  }

  return lines.join('\n');
}
