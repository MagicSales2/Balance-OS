import {
  Commitment,
  DailyIntention,
  EnergyState,
  FinanceMovement,
  LibraryCategory,
  LibraryEntry,
  LifeSpace,
  MoodOption,
} from '../types/balance';
import { formatCurrentDateMeta } from './moodAnalytics';

export interface ParsedChatCaptures {
  energyPatch?: Partial<EnergyState>;
  detectedMood?: MoodOption;
  completedIntentionIds: string[];
  completedIntentionTitles: string[];
  newIntention?: { title: string; spaceId: string; spaceName: string };
  newCommitment?: Commitment;
  newMovement?: FinanceMovement;
  newLibraryEntry?: LibraryEntry;
  diaryHighlights: string[];
}

const WEEKDAY_MAP: { key: string; dayIndex: number; label: string }[] = [
  { key: 'lunes', dayIndex: 0, label: 'Lunes' },
  { key: 'martes', dayIndex: 1, label: 'Martes' },
  { key: 'miércoles', dayIndex: 2, label: 'Miércoles' },
  { key: 'miercoles', dayIndex: 2, label: 'Miércoles' },
  { key: 'jueves', dayIndex: 3, label: 'Jueves' },
  { key: 'viernes', dayIndex: 4, label: 'Viernes' },
  { key: 'sábado', dayIndex: 5, label: 'Sábado' },
  { key: 'sabado', dayIndex: 5, label: 'Sábado' },
  { key: 'domingo', dayIndex: 6, label: 'Domingo' },
];

export function inferSpaceFromText(
  text: string,
  spaces: LifeSpace[]
): { id: string; name: string } {
  const q = text.toLowerCase();
  const findById = (id: string, fallbackName: string) => {
    const found = spaces.find((s) => s.id === id && !s.archived);
    return found ? { id: found.id, name: found.name } : { id, name: fallbackName };
  };

  if (
    q.includes('proyect') ||
    q.includes('ia ') ||
    q.includes(' ia') ||
    q.includes('inteligencia artificial') ||
    q.includes('automat') ||
    q.includes('app') ||
    q.includes('negocio digital')
  ) {
    return findById('proyectos', 'Proyectos');
  }
  if (
    q.includes('descans') ||
    q.includes('caminar') ||
    q.includes('ejercicio') ||
    q.includes('gym') ||
    q.includes('dormir') ||
    q.includes('sueño') ||
    q.includes('salud') ||
    q.includes('terapia') ||
    q.includes('psicólog') ||
    q.includes('psicolog') ||
    q.includes('psiquiatr')
  ) {
    return findById('bienestar', 'Bienestar');
  }
  if (
    q.includes('pagar') ||
    q.includes('gast') ||
    q.includes('ingreso') ||
    q.includes('dinero') ||
    q.includes('presupuesto') ||
    q.includes('banco') ||
    q.includes('factura') ||
    q.includes('ahorr')
  ) {
    return findById('finanzas', 'Finanzas');
  }
  if (
    q.includes('amigo') ||
    q.includes('amiga') ||
    q.includes('familia') ||
    q.includes('mamá') ||
    q.includes('papá') ||
    q.includes('pareja') ||
    q.includes('cena') ||
    q.includes('llamar a')
  ) {
    return findById('relaciones', 'Relaciones y conexiones');
  }
  if (
    q.includes('curso') ||
    q.includes('estudi') ||
    q.includes('leer') ||
    q.includes('libro') ||
    q.includes('aprender')
  ) {
    return findById('desarrollo', 'Desarrollo personal');
  }
  if (
    q.includes('viaj') ||
    q.includes('paseo') ||
    q.includes('naturaleza') ||
    q.includes('salida') ||
    q.includes('película') ||
    q.includes('disfrut')
  ) {
    return findById('vida-disfrute', 'Vida y disfrute');
  }

  return findById('trabajo', 'Trabajo y negocio');
}

function parseCopAmount(text: string): number | null {
  // Match patterns like "$45.000", "45.000", "45000", "45 mil", "120k"
  const milMatch = text.match(/(\d+(?:[.,]\d+)?)\s*(?:mil|k)\b/i);
  if (milMatch) {
    const base = parseFloat(milMatch[1].replace(',', '.'));
    if (!Number.isNaN(base) && base > 0) {
      return Math.round(base * 1000);
    }
  }

  const directMatch = text.match(/\$?\s*(\d{1,3}(?:[.,]\d{3})+|\d{4,9})\b/);
  if (directMatch) {
    const cleaned = directMatch[1].replace(/[.,]/g, '');
    const value = parseInt(cleaned, 10);
    if (!Number.isNaN(value) && value >= 500) {
      return value;
    }
  }
  return null;
}

/**
 * Extrae silenciosamente datos reales mencionados por el usuario en lenguaje natural
 * (ánimo, energía, tareas completadas, nuevos pendientes, compromisos, finanzas en COP y notas).
 */
export function extractStructuredCaptures(params: {
  text: string;
  energy: EnergyState;
  intentions: DailyIntention[];
  spaces: LifeSpace[];
}): ParsedChatCaptures {
  const { text, energy, intentions, spaces } = params;
  const q = text.toLowerCase();
  const result: ParsedChatCaptures = {
    completedIntentionIds: [],
    completedIntentionTitles: [],
    diaryHighlights: [],
  };

  // 1. Mood detection (conversational cues)
  const hasMoodCue =
    q.includes('me siento') ||
    q.includes('estoy ') ||
    q.includes('ando ') ||
    q.includes('amanec') ||
    q.includes('siento ') ||
    q.includes('hoy ') ||
    q.includes('tengo ');

  let detectedMood: MoodOption | undefined;
  if (hasMoodCue || q.length < 40) {
    if (q.includes('muy bien') || q.includes('excelente') || q.includes('genial') || q.includes('motivad')) {
      detectedMood = 'Muy bien';
    } else if (q.includes('ansios') || q.includes('ansiedad')) {
      detectedMood = 'Ansioso';
    } else if (q.includes('estresad') || q.includes('estrés') || q.includes('estres') || q.includes('abrumad')) {
      detectedMood = 'Estresado';
    } else if (q.includes('triste') || q.includes('bajón') || q.includes('bajon') || q.includes('llor')) {
      detectedMood = 'Triste';
    } else if (q.includes('desanim') || q.includes('sin ganas')) {
      detectedMood = 'Algo desanimado';
    } else if (q.includes('frustrad') || q.includes('rabia') || q.includes('enojad')) {
      detectedMood = 'Frustrado';
    } else if (q.includes('cansad') || q.includes('agotad') || q.includes('sin energía') || q.includes('sin energia')) {
      detectedMood = 'Cansado';
    } else if (q.includes('me siento bien') || q.includes('estoy bien') || q.includes('tranquil') || q.includes('en calma')) {
      detectedMood = 'Bien';
    }
  }

  // 2. Physical / mental energy detection
  let nextPhysical: number | undefined;
  let nextMental: number | undefined;

  if (q.includes('energía baja') || q.includes('energia baja') || q.includes('muy cansad') || q.includes('agotad')) {
    nextPhysical = 2;
  } else if (q.includes('mucha energía') || q.includes('mucha energia') || q.includes('energía alta') || q.includes('energia alta')) {
    nextPhysical = 5;
  } else if (q.includes('energía media') || q.includes('energia media')) {
    nextPhysical = 3;
  }

  if (q.includes('mente saturada') || q.includes('bloquead') || q.includes('no puedo pensar') || q.includes('abrumad')) {
    nextMental = 2;
  } else if (q.includes('mente despejada') || q.includes('super enfocado') || q.includes('muy enfocado') || q.includes('claridad mental')) {
    nextMental = 5;
  }

  if (detectedMood || nextPhysical !== undefined || nextMental !== undefined) {
    result.detectedMood = detectedMood;
    result.energyPatch = {
      ...(detectedMood ? { emotionalLabel: detectedMood, customMoodText: '' } : {}),
      ...(nextPhysical !== undefined ? { physical: nextPhysical } : {}),
      ...(nextMental !== undefined ? { mental: nextMental } : {}),
    };
    if (detectedMood) {
      result.diaryHighlights.push(`Estado de ánimo registrado: ${detectedMood}`);
    }
  }

  // 3. Detect completed existing tasks
  const completionCue =
    q.includes('ya hice') ||
    q.includes('ya terminé') ||
    q.includes('ya termine') ||
    q.includes('terminé') ||
    q.includes('termine ') ||
    q.includes('completé') ||
    q.includes('complete ') ||
    q.includes('ya revisé') ||
    q.includes('ya revise') ||
    q.includes('ya logré') ||
    q.includes('listo lo de');

  if (completionCue) {
    const pending = intentions.filter((i) => !i.completed);
    pending.forEach((item) => {
      const keywords = item.title
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !['para', 'como', 'sobre', 'mejorar', 'definir'].includes(w));
      const matched = keywords.some((kw) => q.includes(kw));
      if (matched) {
        result.completedIntentionIds.push(item.id);
        result.completedIntentionTitles.push(item.title);
        result.diaryHighlights.push(`Completado: ${item.title}`);
      }
    });
  }

  // 4. Finance movement capture (COP)
  const isExpense =
    q.includes('gasté') ||
    q.includes('gaste') ||
    q.includes('pagué') ||
    q.includes('pague') ||
    q.includes('compré') ||
    q.includes('compre') ||
    q.includes('invertí') ||
    q.includes('inverti');
  const isIncome =
    q.includes('vendí') ||
    q.includes('vendi') ||
    q.includes('ingres') ||
    q.includes('recibí') ||
    q.includes('recibi') ||
    q.includes('me pagaron') ||
    q.includes('gané') ||
    q.includes('gane');

  if (isExpense || isIncome) {
    const amount = parseCopAmount(text);
    if (amount && amount > 0) {
      const space = inferSpaceFromText(text, spaces);
      const conceptMatch = text.match(
        /(?:en|de|por)\s+([a-záéíóúñ0-9\s]{3,42})/i
      );
      const concept = conceptMatch
        ? conceptMatch[1].trim().replace(/[.,;]+$/, '')
        : isIncome
          ? 'Ingreso registrado por chat'
          : 'Gasto registrado por chat';

      const capitalizedConcept =
        concept.charAt(0).toUpperCase() + concept.slice(1);
      const meta = formatCurrentDateMeta();

      let category = 'Hogar y bienestar';
      if (q.includes('ads') || q.includes('meta') || q.includes('pauta') || q.includes('publicidad')) {
        category = 'Publicidad y Meta Ads';
      } else if (q.includes('magia') || q.includes('desayuno') || q.includes('ancheta') || q.includes('domicilio') || isIncome) {
        category = 'Operación Magia Pastelera';
      } else if (q.includes('ia') || q.includes('proyect') || q.includes('herramienta')) {
        category = 'Proyectos e IA';
      }

      result.newMovement = {
        id: `mov-chat-${Date.now()}`,
        concept: capitalizedConcept,
        category,
        date: meta.dateLabel,
        amount,
        type: isIncome && !isExpense ? 'ingreso' : 'gasto',
        spaceName: space.name,
      };
      result.diaryHighlights.push(
        `${result.newMovement.type === 'ingreso' ? 'Ingreso' : 'Gasto'}: ${capitalizedConcept} ($${amount.toLocaleString('es-CO')} COP)`
      );
    }
  }

  // 5. Scheduled commitment capture (day/time or "agendar"/"cita"/"reunión")
  const hasScheduleCue =
    q.includes('agendar') ||
    q.includes('agenda ') ||
    q.includes('reunión') ||
    q.includes('reunion') ||
    q.includes('cita ') ||
    q.includes('a las ');

  if (hasScheduleCue) {
    const timeMatch = text.match(/a las\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
    let startTime = '10:00';
    if (timeMatch) {
      let hr = parseInt(timeMatch[1], 10);
      const mins = timeMatch[2] ?? '00';
      const meridiem = timeMatch[3]?.toLowerCase();
      if (meridiem === 'pm' && hr < 12) hr += 12;
      if (meridiem === 'am' && hr === 12) hr = 0;
      startTime = `${String(hr).padStart(2, '0')}:${mins}`;
    }

    const matchedDay = WEEKDAY_MAP.find((d) => q.includes(d.key));
    const dayIndex = matchedDay
      ? matchedDay.dayIndex
      : q.includes('mañana')
        ? (new Date().getDay() + 6 + 1) % 7
        : (new Date().getDay() + 6) % 7;
    const dateLabel = matchedDay
      ? matchedDay.label
      : q.includes('mañana')
        ? 'Mañana'
        : 'Hoy';

    const titleMatch = text.match(
      /(?:agendar|reunión|reunion|cita)\s+(?:con|de|para)?\s*([^.,;\n]{3,60})/i
    );
    const rawTitle = titleMatch
      ? titleMatch[0].replace(/^agendar\s+/i, '').trim()
      : text.slice(0, 55).trim();
    const cleanTitle =
      rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1);
    const space = inferSpaceFromText(text, spaces);

    if (timeMatch || matchedDay || q.includes('agendar') || q.includes('cita')) {
      result.newCommitment = {
        id: `com-chat-${Date.now()}`,
        title: cleanTitle,
        spaceId: space.id,
        spaceName: space.name,
        dayIndex,
        dateLabel,
        startTime,
        duration: '45 min',
        kind:
          space.id === 'bienestar'
            ? 'Bienestar'
            : q.includes('reunión') || q.includes('reunion') || q.includes('cita')
              ? 'Encuentro'
              : 'Enfoque',
        completed: false,
      };
      result.diaryHighlights.push(
        `Agendado: ${cleanTitle} (${dateLabel} · ${startTime})`
      );
    }
  }

  // 6. Library Note / Idea capture
  const noteMatch = text.match(
    /^(?:nota|idea|reflexión|reflexion|recurso)\s*[:\-]\s*(.+)/i
  );
  if (noteMatch && noteMatch[1].trim().length > 4) {
    const content = noteMatch[1].trim();
    const space = inferSpaceFromText(content, spaces);
    const prefix = text.split(/[:\-]/)[0].trim().toLowerCase();
    let category: LibraryCategory = 'Nota';
    if (prefix.includes('idea')) category = 'Idea';
    else if (prefix.includes('reflex')) category = 'Reflexión';
    else if (prefix.includes('recurso')) category = 'Recurso';

    result.newLibraryEntry = {
      id: `lib-chat-${Date.now()}`,
      title: content.length > 52 ? `${content.slice(0, 49)}...` : content,
      category,
      spaceName: space.name,
      updatedAt: formatCurrentDateMeta().dateLabel,
      content,
    };
    result.diaryHighlights.push(`${category} guardada en Mi biblioteca`);
  }

  // 7. New task / pending intention capture (only if not already a commitment or note or pure finance)
  if (!result.newCommitment && !result.newLibraryEntry && !result.newMovement) {
    const taskMatch = text.match(
      /^(?:añadir|agregar|anotar|recordar|pendiente|tarea|tengo que|necesito|debo)\s+(.+)/i
    );
    if (
      taskMatch &&
      taskMatch[1].trim().length > 3 &&
      !q.includes('concentrarme en mis proyectos') &&
      !q.includes('reorganizar') &&
      !q.includes('modificar')
    ) {
      const cleanTask = taskMatch[1].trim().replace(/[.,;]+$/, '');
      const titled = cleanTask.charAt(0).toUpperCase() + cleanTask.slice(1);
      const space = inferSpaceFromText(titled, spaces);
      result.newIntention = {
        title: titled,
        spaceId: space.id,
        spaceName: space.name,
      };
      result.diaryHighlights.push(`Nuevo pendiente: ${titled}`);
    }
  }

  // Keep energy variable used cleanly
  void energy;

  return result;
}
