import {
  AiMemoryRecord,
  Commitment,
  DailyIntention,
  DiaryEntry,
  EnergyState,
  EvolutionPoint,
  FinanceMovement,
  LibraryEntry,
  LifeSpace,
  PersonalGoal,
  RelationshipInteraction,
  RelationshipPerson,
  UserPreferences,
} from '../types/balance';
import { analyzeRelationalEcosystem } from './relationalIntelligence';
import {
  buildLifeBalanceSnapshot,
  extractBalanceHighlights,
} from './lifeBalance';
import {
  analyzeMoodPatterns,
  formatCurrentDateMeta,
  getMoodDisplayLabel,
} from './moodAnalytics';

/**
 * Representación compacta y estructurada de la memoria real del usuario.
 * Diseñada para darle contexto completo a la IA consumiendo la mínima
 * cantidad posible de tokens (solo hechos agregados y señales vigentes).
 */
export interface CompactUserMemory {
  profile: {
    name: string;
    city: string;
    currency: string;
    primaryFocus: string;
  };
  today: {
    dateKey: string;
    dateLabel: string;
    hasCheckIn: boolean;
    moodLabel: string;
    physical: number;
    mental: number;
    pendingTasks: { id: string; title: string; spaceName: string }[];
    completedTasksCount: number;
    totalTasksCount: number;
    completionRate: number;
    upcomingCommitments: { title: string; dateLabel: string; startTime: string }[];
  };
  balance: {
    strongAreas: { label: string; presence: number }[];
    weakAreas: { label: string; presence: number; context: string }[];
  };
  moodHistory: {
    totalEntries: number;
    predominantMood: string | null;
    avgMoodScore: number | null;
    avgPhysical: number | null;
    avgMental: number | null;
    recentTrend: string;
    recentTrendLabel: string;
    heavyStreakCount: number;
    topPattern: string | null;
    recommendedActions: string[];
  };
  finances: {
    movementsCount: number;
    totalIncome: number;
    totalExpenses: number;
    netBalance: number;
  };
  goals: {
    totalCount: number;
    activeCount: number;
    completedCount: number;
    avgProgress: number;
    topActive: { title: string; spaceName: string; progress: number; priority: string }[];
  };
  aiMemories: {
    totalCount: number;
    recentTitles: string[];
  };
  recentDiary: {
    dateKey: string;
    dateLabel: string;
    moodLabel?: string;
    summary: string;
  }[];
  relationships: {
    peopleCount: number;
    interactionsCount: number;
    avgWellbeing: number | null;
    calmestNames: string[];
    topInsight: string | null;
  };
  estimatedContextTokens: number;
}

export interface MemoryBuilderInput {
  preferences: UserPreferences;
  energy: EnergyState;
  hasWellbeingCheckIn: boolean;
  spaces: LifeSpace[];
  intentions: DailyIntention[];
  commitments: Commitment[];
  evolution: EvolutionPoint[];
  movements: FinanceMovement[];
  library: LibraryEntry[];
  diary: DiaryEntry[];
  goals?: PersonalGoal[];
  aiMemories?: AiMemoryRecord[];
  relationshipPeople?: RelationshipPerson[];
  relationshipInteractions?: RelationshipInteraction[];
}

export function buildCompactUserMemory(input: MemoryBuilderInput): CompactUserMemory {
  const {
    preferences,
    energy,
    hasWellbeingCheckIn,
    spaces,
    intentions,
    commitments,
    evolution,
    movements,
    library,
    diary,
    goals = [],
    aiMemories = [],
    relationshipPeople = [],
    relationshipInteractions = [],
  } = input;

  const meta = formatCurrentDateMeta();
  const activeIntentions = intentions.filter((i) => !i.postponedTo);
  const pending = activeIntentions.filter((i) => !i.completed);
  const completedCount = activeIntentions.filter((i) => i.completed).length;
  const totalCount = activeIntentions.length;
  const completionRate =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const snapshot = buildLifeBalanceSnapshot('semana', {
    energy,
    hasWellbeingCheckIn,
    spaces,
    intentions,
    commitments,
    evolution,
    movements,
    library,
    relationshipInteractions,
  });
  const { higherAttention, needsMoreSpace } = extractBalanceHighlights(
    snapshot.dimensions
  );

  const moodAnalysis = analyzeMoodPatterns(evolution, intentions, spaces);
  const relEco = analyzeRelationalEcosystem({
    people: relationshipPeople,
    interactions: relationshipInteractions,
    evolution,
    intentions,
    movements,
    spaces,
  });

  const totalIncome = movements
    .filter((m) => m.type === 'ingreso')
    .reduce((acc, m) => acc + m.amount, 0);
  const totalExpenses = movements
    .filter((m) => m.type === 'gasto')
    .reduce((acc, m) => acc + m.amount, 0);

  const recentDiary = [...diary]
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .slice(0, 5)
    .map((d) => ({
      dateKey: d.dateKey,
      dateLabel: d.dateLabel,
      moodLabel: d.moodLabel,
      summary: d.summary.slice(0, 180),
    }));

  const activeGoals = goals.filter(
    (g) => g.status === 'en_progreso' || g.status === 'pendiente'
  );
  const completedGoalsCount = goals.filter((g) => g.status === 'completado').length;
  const avgGoalProgress =
    goals.length > 0
      ? Math.round(goals.reduce((sum, g) => sum + g.progress, 0) / goals.length)
      : 0;

  const coreMemory = {
    profile: {
      name: preferences.name.trim(),
      city: preferences.city ?? 'Medellín, Colombia',
      currency: preferences.currency,
      primaryFocus:
        'Optimizar y automatizar Magia Pastelera para liberar tiempo hacia proyectos digitales e IA.',
    },
    today: {
      dateKey: meta.dateKey,
      dateLabel: meta.headerDateLabel,
      hasCheckIn: hasWellbeingCheckIn,
      moodLabel: hasWellbeingCheckIn
        ? getMoodDisplayLabel(energy.emotionalLabel, energy.customMoodText)
        : 'Sin registrar hoy',
      physical: energy.physical,
      mental: energy.mental,
      pendingTasks: pending.slice(0, 6).map((t) => ({
        id: t.id,
        title: t.title,
        spaceName: t.spaceName,
      })),
      completedTasksCount: completedCount,
      totalTasksCount: totalCount,
      completionRate,
      upcomingCommitments: commitments
        .filter((c) => !c.completed)
        .slice(0, 4)
        .map((c) => ({
          title: c.title,
          dateLabel: c.dateLabel,
          startTime: c.startTime,
        })),
    },
    balance: {
      strongAreas: higherAttention.map((d) => ({
        label: d.label,
        presence: d.presence,
      })),
      weakAreas: needsMoreSpace.map((d) => ({
        label: d.label,
        presence: d.presence,
        context: d.exampleContext,
      })),
    },
    moodHistory: {
      totalEntries: moodAnalysis.totalEntries,
      predominantMood: moodAnalysis.predominantMood?.label ?? null,
      avgMoodScore: moodAnalysis.avgMoodScore,
      avgPhysical: moodAnalysis.avgPhysical,
      avgMental: moodAnalysis.avgMental,
      recentTrend: moodAnalysis.recentTrend,
      recentTrendLabel: moodAnalysis.recentTrendLabel,
      heavyStreakCount: moodAnalysis.heavyStreakCount,
      topPattern: moodAnalysis.patterns[0]?.detail ?? null,
      recommendedActions: moodAnalysis.recommendedActions,
    },
    finances: {
      movementsCount: movements.length,
      totalIncome,
      totalExpenses,
      netBalance: totalIncome - totalExpenses,
    },
    goals: {
      totalCount: goals.length,
      activeCount: activeGoals.length,
      completedCount: completedGoalsCount,
      avgProgress: avgGoalProgress,
      topActive: activeGoals.slice(0, 4).map((g) => ({
        title: g.title,
        spaceName: g.spaceName,
        progress: g.progress,
        priority: g.priority,
      })),
    },
    aiMemories: {
      totalCount: aiMemories.length,
      recentTitles: aiMemories.slice(0, 5).map((m) => m.title),
    },
    recentDiary,
    relationships: {
      peopleCount: relEco.totalPeople,
      interactionsCount: relEco.totalInteractions,
      avgWellbeing: relEco.avgWellbeing,
      calmestNames: relEco.calmestPeople.slice(0, 3).map((c) => c.person.name),
      topInsight: relEco.insights[0]?.hecho ?? null,
    },
  };

  // Approximate token footprint (~4 chars per token) for compact structured JSON
  const serializedLength = JSON.stringify(coreMemory).length;
  const estimatedContextTokens = Math.max(60, Math.round(serializedLength / 4));

  return {
    ...coreMemory,
    estimatedContextTokens,
  };
}

/**
 * Construye o actualiza automáticamente el resumen corto del Diario del día
 * a partir de lo ocurrido y conversado hoy (sin inventar hechos).
 */
export function synthesizeTodayDiaryEntry(params: {
  existingEntry?: DiaryEntry;
  memory: CompactUserMemory;
  newHighlight?: string;
  newChatTopic?: string;
}): DiaryEntry {
  const { existingEntry, memory, newHighlight, newChatTopic } = params;
  const nowMeta = formatCurrentDateMeta();
  const timeStr = new Date().toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const highlights = [...(existingEntry?.highlights ?? [])];
  if (newHighlight && !highlights.includes(newHighlight)) {
    highlights.unshift(newHighlight);
  }

  const chatTopics = [...(existingEntry?.chatTopics ?? [])];
  if (newChatTopic) {
    const cleanTopic =
      newChatTopic.length > 90 ? `${newChatTopic.slice(0, 87)}...` : newChatTopic;
    if (!chatTopics.includes(cleanTopic)) {
      chatTopics.unshift(cleanTopic);
    }
  }

  const parts: string[] = [];

  if (memory.today.hasCheckIn) {
    const energyDetails: string[] = [];
    if (memory.today.physical > 0) energyDetails.push(`física ${memory.today.physical}/5`);
    if (memory.today.mental > 0) energyDetails.push(`mental ${memory.today.mental}/5`);
    parts.push(
      `Hoy registraste un estado de ánimo "${memory.today.moodLabel}"${
        energyDetails.length > 0 ? ` (${energyDetails.join(', ')})` : ''
      }.`
    );
  }

  if (memory.today.completedTasksCount > 0) {
    parts.push(
      `Completaste ${memory.today.completedTasksCount} de ${memory.today.totalTasksCount} pendientes activos (${memory.today.completionRate}%).`
    );
  } else if (memory.today.pendingTasks.length > 0) {
    parts.push(
      `Tienes ${memory.today.pendingTasks.length} pendiente(s) en foco, iniciando por "${memory.today.pendingTasks[0].title}".`
    );
  }

  if (chatTopics.length > 0) {
    parts.push(
      `En la conversación de hoy se abordó: ${chatTopics.slice(0, 2).join(' · ')}.`
    );
  }

  if (memory.finances.movementsCount > 0 && highlights.some((h) => h.includes('$'))) {
    parts.push(
      `Balance financiero registrado acumulado: $${memory.finances.netBalance.toLocaleString('es-CO')} COP.`
    );
  }

  const weakArea = memory.balance.weakAreas[0];
  const weakAreaNote = weakArea
    ? `Área que pide más espacio: ${weakArea.label} (${weakArea.presence}%).`
    : undefined;

  const summary =
    parts.length > 0
      ? parts.join(' ')
      : 'Día iniciado en calma. A medida que converses o registres avances, la IA resumirá aquí lo más relevante.';

  const energyNote =
    memory.today.physical > 0 || memory.today.mental > 0
      ? `Física ${memory.today.physical || '—'}/5 · Mental ${memory.today.mental || '—'}/5`
      : existingEntry?.energyNote;

  const productivityNote =
    memory.today.totalTasksCount > 0
      ? `${memory.today.completedTasksCount}/${memory.today.totalTasksCount} pendientes (${memory.today.completionRate}%)`
      : undefined;

  return {
    id: existingEntry?.id ?? `diary-${nowMeta.dateKey}`,
    dateKey: nowMeta.dateKey,
    dateLabel: nowMeta.headerDateLabel,
    updatedAt: timeStr,
    summary,
    highlights: highlights.slice(0, 6),
    chatTopics: chatTopics.slice(0, 5),
    moodLabel: memory.today.hasCheckIn
      ? memory.today.moodLabel
      : existingEntry?.moodLabel,
    energyNote,
    productivityNote,
    weakAreaNote,
    personalNote: existingEntry?.personalNote,
    aiGenerated: true,
    origin: existingEntry?.origin ?? 'ia',
  };
}
