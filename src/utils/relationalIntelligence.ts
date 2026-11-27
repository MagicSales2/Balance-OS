import {
  DailyIntention,
  EnergyState,
  EvolutionPoint,
  FinanceMovement,
  InitiativeSide,
  InteractionType,
  LifeSpace,
  RelationshipInteraction,
  RelationshipKind,
  RelationshipPerson,
} from '../types/balance';
import { formatCurrentDateMeta } from './moodAnalytics';

export const DEFAULT_RELATIONSHIP_CATEGORIES: string[] = [
  'Kaleido',
  'Chat',
  'Tinder',
  'Amistad',
  'Familia',
  'Trabajo / Negocio',
];

export interface RelationalExtractionResult {
  matchedExistingPerson?: RelationshipPerson;
  newPersonDraft?: RelationshipPerson;
  interaction: RelationshipInteraction;
  personName: string;
  isNewPerson: boolean;
  newImportantNote?: string;
}

export interface PersonMetrics {
  person: RelationshipPerson;
  interactionCount: number;
  inPersonCount: number;
  remoteCount: number;
  lastDateLabel: string;
  frequencyLabel: string;
  avgWellbeing: number | null;
  initiativeCounts: {
    yo: number;
    otra_persona: number;
    mutua: number;
    no_especificada: number;
  };
  knownInitiativeTotal: number;
  userInitiativePct: number | null;
  otherInitiativePct: number | null;
  reciprocityPct: number | null;
  reciprocityLabel:
    | 'Equilibrada'
    | 'Más iniciativa tuya'
    | 'Más iniciativa suya'
    | 'En observación';
  /** Porcentaje estimado de vínculo seguro (calma, coherencia y baja ansiedad) */
  secureBondPct: number | null;
  evolutionLabel:
    | 'En fortalecimiento'
    | 'Estable y serena'
    | 'Con tensión reciente'
    | 'Primeros registros';
  personPattern: string | null;
  frequentLocations: string[];
  tenseCount: number;
  calmCount: number;
}

export interface RelationalInsight {
  id: string;
  title: string;
  hecho: string;
  percepcion: string;
  hipotesis: string;
  relatedPersonName?: string;
}

export interface CrossDomainInsight {
  id: string;
  domain: string;
  title: string;
  detail: string;
}

export interface RelationalEcosystemAnalysis {
  totalPeople: number;
  totalInteractions: number;
  inPersonTotal: number;
  remoteTotal: number;
  weeklyCadenceLabel: string;
  avgWellbeing: number | null;
  globalSecureBondPct: number | null;
  feelingBreakdown: {
    calm: number;
    neutral: number;
    tense: number;
    total: number;
  };
  recentActivityTimeline: Array<{
    dateKey: string;
    label: string;
    count: number;
    inPerson: number;
  }>;
  globalInitiative: {
    yo: number;
    otra_persona: number;
    mutua: number;
    knownTotal: number;
  };
  personMetrics: PersonMetrics[];
  topTimePeople: PersonMetrics[];
  calmestPeople: PersonMetrics[];
  insights: RelationalInsight[];
  crossDomain: CrossDomainInsight[];
  proactiveQuestion: string | null;
}

const STOPWORDS_NAMES = new Set([
  'hoy',
  'ayer',
  'mañana',
  'manana',
  'lunes',
  'martes',
  'miércoles',
  'miercoles',
  'jueves',
  'viernes',
  'sábado',
  'sabado',
  'domingo',
  'balance',
  'magia',
  'pastelera',
  'meta',
  'ads',
  'whatsapp',
  'medellín',
  'medellin',
  'colombia',
  'trabajo',
  'negocio',
  'proyectos',
  'bienestar',
  'finanzas',
  'relaciones',
  'nadie',
  'alguien',
  'todos',
  'todas',
  'mucho',
  'mucha',
  'poco',
  'calma',
  'estrés',
  'estres',
  'ansiedad',
  'energía',
  'energia',
  'ganas',
  'tiempo',
  'cuidado',
  'duda',
  'miedo',
  'paz',
  'frustración',
  'frustracion',
  'tristeza',
  'alegría',
  'alegria',
  'dinero',
  'plata',
  'casa',
  'oficina',
  'café',
  'cafe',
  'almuerzo',
  'cena',
  'desayuno',
  'plan',
  'planes',
  'esto',
  'eso',
  'ella',
  'él',
  'el',
  'ellos',
  'ellas',
  'nosotros',
  'mi',
  'tu',
  'su',
  'un',
  'una',
  'unos',
  'unas',
  'los',
  'las',
  'del',
  'que',
  'para',
  'por',
  'pero',
  'como',
  'cuando',
  'donde',
  'quien',
  'quién',
]);

const FAMILY_ROLE_MAP: { pattern: RegExp; canonical: string; kind: RelationshipKind }[] = [
  { pattern: /\bmi mam[áa]\b/i, canonical: 'Mamá', kind: 'Familia' },
  { pattern: /\bmi pap[áa]\b/i, canonical: 'Papá', kind: 'Familia' },
  { pattern: /\bmi hermana\b/i, canonical: 'Hermana', kind: 'Familia' },
  { pattern: /\bmi hermano\b/i, canonical: 'Hermano', kind: 'Familia' },
  { pattern: /\bmi pareja\b/i, canonical: 'Mi pareja', kind: 'Pareja / Vínculo afectivo' },
  { pattern: /\bmi novia\b/i, canonical: 'Mi pareja', kind: 'Pareja / Vínculo afectivo' },
  { pattern: /\bmi novio\b/i, canonical: 'Mi pareja', kind: 'Pareja / Vínculo afectivo' },
];

const INTERACTION_VERBS: { pattern: RegExp; type: InteractionType }[] = [
  {
    pattern:
      /\b(discut[íi]|discutimos|pele[ée]|peleamos|me molest[ée]|tuve un roce|tuvimos un roce|me dej[óo] en visto|no me respondi[óo]|me cancel[óo]|se cancel[óo]|me ignor[óo])\b/i,
    type: 'discusion',
  },
  {
    pattern:
      /\b(me vi|nos vimos|sal[íi]|salimos|almorc[ée]|almorzamos|cen[ée]|cenamos|tom[ée] caf[ée]|tomamos caf[ée]|camin[ée]|caminamos|fui a|fuimos|estuve con|visit[ée]|pas[ée] tiempo|compart[íi]|compartimos)\b/i,
    type: 'encuentro',
  },
  {
    pattern:
      /\b(planeamos|quedamos|vamos a|invit[ée]|me invit[óo]|propuse|me propuso|hicimos plan)\b/i,
    type: 'plan',
  },
  {
    pattern:
      /\b(me escribi[óo]|le escrib[íi]|chate[ée]|chateamos|mand[óo] mensaje|le mand[ée])\b/i,
    type: 'mensaje',
  },
  {
    pattern:
      /\b(habl[ée]|hablamos|convers[ée]|conversamos|me llam[óo]|llam[ée]|me cont[óo]|le cont[ée]|charlamos|desahogu[ée])\b/i,
    type: 'conversacion',
  },
  {
    pattern: /\b(viv[íi]|vivimos|hicimos|pas[óo] algo con)\b/i,
    type: 'experiencia',
  },
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function isLikelyQueryOnly(text: string): boolean {
  const trimmed = text.trim();
  const q = normalizeText(trimmed);
  if (trimmed.startsWith('¿') || trimmed.endsWith('?')) {
    // Unless the user is telling an event AND asking a question in the same long message
    const hasStrongNarrative = INTERACTION_VERBS.some((v) => v.pattern.test(trimmed));
    if (!hasStrongNarrative || trimmed.length < 75) {
      return true;
    }
  }
  return (
    q.startsWith('como ha evolucionado') ||
    q.startsWith('quien suele') ||
    q.startsWith('que personas') ||
    q.startsWith('que patrones') ||
    q.startsWith('estoy repitiendo') ||
    q.startsWith('cuales son mis patrones') ||
    q.startsWith('que conexiones') ||
    q.startsWith('como va mi relacion') ||
    q.startsWith('dime sobre') ||
    q.startsWith('cuentame sobre')
  );
}

function detectInitiative(text: string): InitiativeSide {
  const q = normalizeText(text);

  const mutual =
    q.includes('acordamos') ||
    q.includes('quedamos los dos') ||
    q.includes('ambos') ||
    q.includes('mutu') ||
    q.includes('nos pusimos de acuerdo');
  if (mutual) return 'mutua';

  const otherSide =
    q.includes('me escribio') ||
    q.includes('me invito') ||
    q.includes('me llamo') ||
    q.includes('me busco') ||
    q.includes('me propuso') ||
    q.includes('me dijo para') ||
    q.includes('tomo la iniciativa') ||
    q.includes('ella me') ||
    q.includes('el me');
  const userSide =
    q.includes('le escribi') ||
    q.includes('yo escribi') ||
    q.includes('lo invite') ||
    q.includes('la invite') ||
    q.includes('invite a') ||
    q.includes('yo propuse') ||
    q.includes('propuse ') ||
    q.includes('tome la iniciativa') ||
    q.includes('lo busque') ||
    q.includes('la busque') ||
    q.includes('llame a') ||
    q.includes('siempre escribo yo') ||
    q.includes('fui yo quien');

  if (userSide && otherSide) return 'mutua';
  if (userSide) return 'yo';
  if (otherSide) return 'otra_persona';
  return 'no_especificada';
}

function detectRelationalFeeling(text: string): {
  label: string;
  score: number;
} {
  const q = normalizeText(text);

  if (
    q.includes('tranquil') ||
    q.includes('en paz') ||
    q.includes('recargad') ||
    q.includes('muy bien') ||
    q.includes('feliz') ||
    q.includes('genial') ||
    q.includes('escuchad') ||
    q.includes('entendid') ||
    q.includes('comodo') ||
    q.includes('comoda') ||
    q.includes('aliviad') ||
    q.includes('agradecid')
  ) {
    if (q.includes('muy bien') || q.includes('recargad') || q.includes('feliz') || q.includes('en paz')) {
      return { label: 'Tranquilo y recargado', score: 9 };
    }
    return { label: 'Tranquilo y cómodo', score: 8.2 };
  }

  if (q.includes('insegur') || q.includes('duda') || q.includes('confundid')) {
    return { label: 'Con inseguridad o duda', score: 3.5 };
  }
  if (q.includes('ansios') || q.includes('ansiedad') || q.includes('nervios')) {
    return { label: 'Ansioso o tenso', score: 3.2 };
  }
  if (
    q.includes('triste') ||
    q.includes('dolio') ||
    q.includes('herid') ||
    q.includes('ignorad') ||
    q.includes('solo') ||
    q.includes('decepcion')
  ) {
    return { label: 'Triste o afectado', score: 3 };
  }
  if (
    q.includes('frustrad') ||
    q.includes('molest') ||
    q.includes('rabia') ||
    q.includes('incomod') ||
    q.includes('tens') ||
    q.includes('drenad') ||
    q.includes('agotad')
  ) {
    return { label: 'Incómodo o desgastado', score: 3.5 };
  }
  if (q.includes('bien') || q.includes('agradable') || q.includes('chevere') || q.includes('bacano')) {
    return { label: 'Bien', score: 7.8 };
  }
  if (q.includes('raro') || q.includes('distante') || q.includes('frio')) {
    return { label: 'Algo distante o pensativo', score: 4.8 };
  }

  return { label: 'No especificado explícitamente', score: 6 };
}

function inferRelationshipKind(
  text: string,
  customCategories: string[] = DEFAULT_RELATIONSHIP_CATEGORIES
): RelationshipKind {
  const q = normalizeText(text);

  // 1. Prioritize explicit mention of any user-defined category (e.g. Kaleido, Tinder, Chat, etc.)
  for (const cat of customCategories) {
    const normCat = normalizeText(cat);
    if (normCat.length >= 3) {
      const escaped = normCat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`\\b${escaped}\\b`, 'i').test(q)) {
        return cat;
      }
    }
  }

  if (
    q.includes('mama') ||
    q.includes('papa') ||
    q.includes('hermano') ||
    q.includes('hermana') ||
    q.includes('primo') ||
    q.includes('prima') ||
    q.includes('tio') ||
    q.includes('tia') ||
    q.includes('familia')
  ) {
    return 'Familia';
  }
  if (
    q.includes('cliente') ||
    q.includes('proveedor') ||
    q.includes('socio') ||
    q.includes('trabajo') ||
    q.includes('proyecto') ||
    q.includes('reunion')
  ) {
    return 'Trabajo / Negocio';
  }
  if (q.includes('amigo') || q.includes('amiga') || q.includes('parce')) {
    return 'Amistad';
  }
  return customCategories[0] ?? 'Amistad';
}

function extractCandidateName(
  text: string,
  existingPeople: RelationshipPerson[]
): { existing?: RelationshipPerson; name?: string; kindHint?: RelationshipKind } {
  const normText = normalizeText(text);

  // 1. Match existing people first (exact word boundary)
  for (const person of existingPeople) {
    const namesToCheck = [person.name, ...(person.aliases ?? [])];
    for (const candidate of namesToCheck) {
      const normCand = normalizeText(candidate);
      if (normCand.length < 2) continue;
      const re = new RegExp(`\\b${normCand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (re.test(normText)) {
        return { existing: person, name: person.name };
      }
    }
  }

  // 2. Match explicit family/partner roles
  for (const role of FAMILY_ROLE_MAP) {
    if (role.pattern.test(text)) {
      const existing = existingPeople.find(
        (p) => normalizeText(p.name) === normalizeText(role.canonical)
      );
      if (existing) return { existing, name: existing.name };
      return { name: role.canonical, kindHint: role.kind };
    }
  }

  // 3. Extract proper name after prepositions or before relational verbs
  const patterns = [
    /\b(?:con|junto a)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,20})\b/,
    /\b(?:a|de)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,20})\b(?=\s+(?:le|me|nos|hoy|ayer|y|pero|para|,|\.))/,
    /\b([A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,20})\s+(?:me escribi[óo]|me invit[óo]|me llam[óo]|me dijo|me cancel[óo]|no me respondi[óo]|me busc[óo]|me cont[óo]|estuvo|se port[óo])\b/,
    /\b(?:con|a)\s+(?:mi amigo|mi amiga|mi socio|mi socia)\s+([A-ZÁÉÍÓÚÑa-záéíóúñ]{3,20})\b/i,
    /\b(?:vi a|llam[ée] a|escrib[íi] a|invit[ée] a|visit[ée] a)\s+([A-ZÁÉÍÓÚÑa-záéíóúñ]{3,20})\b/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      const raw = match[1].trim();
      if (!STOPWORDS_NAMES.has(normalizeText(raw))) {
        const formatted = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
        return { name: formatted };
      }
    }
  }

  // 4. Lowercase fallback right after strong interaction verb + "con" (e.g. "hablé con sebastian")
  const lowerConMatch = text.match(
    /\b(?:me vi|nos vimos|sal[íi]|salimos|habl[ée]|hablamos|convers[ée]|discut[íi]|discutimos|almorc[ée]|cen[ée]|camin[ée]|estuve|quedamos|chate[ée]|compart[íi])\s+con\s+([a-záéíóúñ]{3,20})\b/i
  );
  if (lowerConMatch && lowerConMatch[1]) {
    const raw = lowerConMatch[1].trim();
    if (!STOPWORDS_NAMES.has(normalizeText(raw))) {
      const formatted = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
      return { name: formatted };
    }
  }

  return {};
}

function extractSharedTopic(text: string): string | undefined {
  const match = text.match(
    /\b(?:hablamos|conversamos|charlamos|compartimos|fuimos a|me cont[óo]|le cont[ée])\s+(?:de|sobre|acerca de)?\s*([^.,;\n]{5,90})/i
  );
  if (match && match[1]) {
    const cleaned = match[1].trim();
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }
  return undefined;
}

function extractPerception(text: string): string | undefined {
  const match = text.match(
    /\b(?:siento que|creo que|pienso que|me dio la impresi[óo]n de que|me da miedo que|parece que)\s+([^.,;\n]{5,110})/i
  );
  if (match && match[0]) {
    const cleaned = match[0].trim();
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }
  return undefined;
}

function extractRememberDetail(text: string): string | undefined {
  const match = text.match(
    /\b(?:recordar que|le gusta|cumple|est[áa] pasando por|vive en|trabaja en|ama|prefiere)\s+([^.,;\n]{4,95})/i
  );
  if (match && match[0]) {
    const cleaned = match[0].trim();
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }
  return undefined;
}

function extractLocation(text: string): string | undefined {
  const match = text.match(
    /\b(?:en el|en la|en los|en las|en|por)\s+(Laureles|Poblado|El Poblado|Envigado|Provenza|Ciudad del R[íi]o|Sabaneta|Bel[ée]n|Estadio|Centro|WhatsApp|Kaleido|Tinder|Instagram|mi casa|su casa|el parque|un caf[ée]|caf[ée]\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+|[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?)\b/
  );
  if (match && match[1]) {
    const loc = match[1].trim();
    if (!STOPWORDS_NAMES.has(normalizeText(loc))) {
      return loc;
    }
  }
  return undefined;
}

function extractActivity(text: string, type: InteractionType): string {
  const q = normalizeText(text);
  if (q.includes('cafe') || q.includes('tinto')) return 'Café y conversación';
  if (q.includes('almorz') || q.includes('almuerzo')) return 'Almuerzo';
  if (q.includes('cen') || q.includes('comimos') || q.includes('comer')) return 'Cena / comida';
  if (q.includes('camin')) return 'Caminata';
  if (q.includes('cine') || q.includes('peli')) return 'Cine / película';
  if (q.includes('audio') || q.includes('llam')) return 'Llamada / nota de voz';
  if (q.includes('discut') || q.includes('pelea')) return 'Diferencia / conversación tensa';
  if (q.includes('plan')) return 'Plan compartido';
  if (type === 'mensaje') return 'Conversación por chat';
  if (type === 'encuentro') return 'Encuentro presencial';
  if (type === 'conversacion') return 'Conversación';
  return 'Interacción';
}

/**
 * Detecta si el usuario está relatando una interacción real con una persona
 * (distinguiendo mención/pregunta vs acontecimiento real) y extrae hechos,
 * emoción, iniciativa, percepción y detalles relevantes sin inventar nada.
 */
export function extractRelationalInteraction(params: {
  text: string;
  people: RelationshipPerson[];
  energy: EnergyState;
  hasWellbeingCheckIn: boolean;
  customCategories?: string[];
}): RelationalExtractionResult | null {
  const { text, people, energy, hasWellbeingCheckIn, customCategories } = params;
  if (text.trim().length < 10) return null;
  if (isLikelyQueryOnly(text)) return null;

  const matchedVerb = INTERACTION_VERBS.find((v) => v.pattern.test(text));
  if (!matchedVerb) return null;

  const candidate = extractCandidateName(text, people);
  if (!candidate.name) return null;

  const nowMeta = formatCurrentDateMeta();
  const isNewPerson = !candidate.existing;
  const personId = candidate.existing?.id ?? `rel-person-${Date.now()}`;
  const personName = candidate.existing?.name ?? candidate.name;

  const feeling = detectRelationalFeeling(text);
  const initiative = detectInitiative(text);
  const sharedTopic = extractSharedTopic(text);
  const perceptionNote = extractPerception(text);
  const rememberDetail = extractRememberDetail(text);
  const location = extractLocation(text);
  const activity = extractActivity(text, matchedVerb.type);

  const factSummary =
    text.trim().length > 150 ? `${text.trim().slice(0, 147)}...` : text.trim();

  const linkedEnergySnapshot = hasWellbeingCheckIn
    ? `Ánimo general: ${energy.emotionalLabel}${
        energy.physical > 0 ? ` · Física ${energy.physical}/5` : ''
      }${energy.mental > 0 ? ` · Mental ${energy.mental}/5` : ''}`
    : undefined;

  const interaction: RelationshipInteraction = {
    id: `rel-int-${Date.now()}`,
    personId,
    dateKey: nowMeta.dateKey,
    dateLabel: nowMeta.dateLabel,
    fullDate: nowMeta.fullDate,
    type: matchedVerb.type,
    activity,
    location,
    factSummary,
    sharedTopic,
    userFeeling: feeling.label,
    emotionalWellbeingScore: feeling.score,
    initiative,
    perceptionNote,
    rememberDetail,
    linkedEnergySnapshot,
    sourceQuote: text.trim(),
  };

  const newPersonDraft: RelationshipPerson | undefined = isNewPerson
    ? {
        id: personId,
        name: personName,
        kind: candidate.kindHint ?? inferRelationshipKind(text, customCategories),
        bondNature: 'Conociéndose',
        importantNotes: rememberDetail ? [rememberDetail] : [],
        createdAt: nowMeta.dateLabel,
        updatedAt: nowMeta.dateLabel,
      }
    : undefined;

  return {
    matchedExistingPerson: candidate.existing,
    newPersonDraft,
    interaction,
    personName,
    isNewPerson,
    newImportantNote: rememberDetail,
  };
}

export function computePersonMetrics(
  person: RelationshipPerson,
  allInteractions: RelationshipInteraction[]
): PersonMetrics {
  const list = allInteractions.filter((i) => i.personId === person.id);
  const interactionCount = list.length;
  const latest = list[0];

  const inPersonCount = list.filter(
    (i) => i.type === 'encuentro' || i.type === 'plan' || i.type === 'experiencia'
  ).length;
  const remoteCount = interactionCount - inPersonCount;

  const initiativeCounts = {
    yo: list.filter((i) => i.initiative === 'yo').length,
    otra_persona: list.filter((i) => i.initiative === 'otra_persona').length,
    mutua: list.filter((i) => i.initiative === 'mutua').length,
    no_especificada: list.filter((i) => i.initiative === 'no_especificada').length,
  };

  const knownInitiativeTotal =
    initiativeCounts.yo +
    initiativeCounts.otra_persona +
    initiativeCounts.mutua;

  const userInitiativePct =
    knownInitiativeTotal > 0
      ? Math.round(
          ((initiativeCounts.yo + initiativeCounts.mutua * 0.5) /
            knownInitiativeTotal) *
            100
        )
      : null;
  const otherInitiativePct =
    userInitiativePct !== null ? 100 - userInitiativePct : null;

  // Reciprocity balance score (100% when 50/50 or mutual; decreases proportionally with imbalance)
  const reciprocityPct =
    userInitiativePct !== null
      ? Math.max(20, Math.round(100 - Math.abs(userInitiativePct - 50) * 1.4))
      : null;

  let reciprocityLabel: PersonMetrics['reciprocityLabel'] = 'En observación';
  if (knownInitiativeTotal >= 2 && userInitiativePct !== null) {
    if (userInitiativePct >= 68) reciprocityLabel = 'Más iniciativa tuya';
    else if (userInitiativePct <= 32) reciprocityLabel = 'Más iniciativa suya';
    else reciprocityLabel = 'Equilibrada';
  }

  const avgWellbeing =
    interactionCount > 0
      ? list.reduce((acc, i) => acc + i.emotionalWellbeingScore, 0) /
        interactionCount
      : null;

  const tenseCount = list.filter((i) => i.emotionalWellbeingScore <= 4.5).length;
  const calmCount = list.filter((i) => i.emotionalWellbeingScore >= 7.5).length;

  // Estimated "Vínculo seguro %" reflecting calm consistency, low tension, and balanced reciprocity
  let secureBondPct: number | null = null;
  if (interactionCount > 0 && avgWellbeing !== null) {
    const wellbeingPart = (avgWellbeing / 10) * 65;
    const reciprocityPart = ((reciprocityPct ?? 72) / 100) * 20;
    const stabilityPart = (1 - tenseCount / interactionCount) * 15;
    secureBondPct = Math.max(
      15,
      Math.min(98, Math.round(wellbeingPart + reciprocityPart + stabilityPart))
    );
  }

  let evolutionLabel: PersonMetrics['evolutionLabel'] = 'Primeros registros';
  if (interactionCount >= 2 && avgWellbeing !== null) {
    const recentSlice = list.slice(0, Math.min(2, list.length));
    const recentAvg =
      recentSlice.reduce((acc, i) => acc + i.emotionalWellbeingScore, 0) /
      recentSlice.length;
    if (recentAvg <= 4.5) evolutionLabel = 'Con tensión reciente';
    else if (recentAvg >= 7.8) evolutionLabel = 'En fortalecimiento';
    else evolutionLabel = 'Estable y serena';
  }

  const frequencyLabel =
    interactionCount === 0
      ? 'Sin interacciones'
      : interactionCount >= 4
        ? 'Frecuente'
        : interactionCount >= 2
          ? 'Activa'
          : 'Inicial';

  const frequentLocations = Array.from(
    new Set(
      list
        .map((i) => i.location?.trim())
        .filter((loc): loc is string => Boolean(loc))
    )
  ).slice(0, 5);

  // Per-person concise grounded pattern observation
  let personPattern: string | null = null;
  if (interactionCount >= 2 && avgWellbeing !== null) {
    const inPersonInts = list.filter(
      (i) => i.type === 'encuentro' || i.type === 'plan' || i.type === 'experiencia'
    );
    const msgInts = list.filter((i) => i.type === 'mensaje' || i.type === 'conversacion');
    const inPersonAvg =
      inPersonInts.length > 0
        ? inPersonInts.reduce((acc, i) => acc + i.emotionalWellbeingScore, 0) /
          inPersonInts.length
        : null;
    const msgAvg =
      msgInts.length > 0
        ? msgInts.reduce((acc, i) => acc + i.emotionalWellbeingScore, 0) / msgInts.length
        : null;

    if (
      inPersonAvg !== null &&
      msgAvg !== null &&
      inPersonAvg - msgAvg >= 1.8
    ) {
      personPattern = `Por chat o mensajes a veces aparece duda (${msgAvg.toFixed(1)}/10), pero en los ${inPersonCount} encuentro(s) presencial(es) tu tranquilidad sube de forma consistente (${inPersonAvg.toFixed(1)}/10).`;
    } else if (reciprocityLabel === 'Más iniciativa tuya') {
      personPattern = `Has dado el primer paso en el ${userInitiativePct}% de los registros con dato; conviene observar si la calidad del encuentro compensa esa diferencia o te genera desgaste.`;
    } else if (avgWellbeing >= 7.8 && reciprocityLabel === 'Equilibrada') {
      personPattern = `Vínculo consistente y recíproco: la iniciativa se reparte de forma natural y sales con sensación de calma (${avgWellbeing.toFixed(1)}/10).`;
    } else if (tenseCount >= 2) {
      personPattern = `Hay ${tenseCount} momentos recientes de tensión; revisar hechos separados de suposiciones ayuda a aclarar qué esperas de este vínculo.`;
    } else {
      personPattern = `Dinámica estable en ${interactionCount} registro(s), con bienestar promedio de ${avgWellbeing.toFixed(1)}/10.`;
    }
  }

  return {
    person,
    interactionCount,
    inPersonCount,
    remoteCount,
    lastDateLabel: latest?.dateLabel ?? 'Sin fecha',
    frequencyLabel,
    avgWellbeing,
    initiativeCounts,
    knownInitiativeTotal,
    userInitiativePct,
    otherInitiativePct,
    reciprocityPct,
    reciprocityLabel,
    secureBondPct,
    evolutionLabel,
    personPattern,
    frequentLocations,
    tenseCount,
    calmCount,
  };
}

export function analyzeRelationalEcosystem(params: {
  people: RelationshipPerson[];
  interactions: RelationshipInteraction[];
  evolution: EvolutionPoint[];
  intentions: DailyIntention[];
  movements: FinanceMovement[];
  spaces: LifeSpace[];
}): RelationalEcosystemAnalysis {
  const { people, interactions, evolution, intentions, movements } = params;

  const personMetrics = people
    .map((person) => computePersonMetrics(person, interactions))
    .sort((a, b) => b.interactionCount - a.interactionCount);

  const topTimePeople = [...personMetrics]
    .filter((pm) => pm.interactionCount > 0)
    .sort((a, b) => {
      if (b.interactionCount !== a.interactionCount) {
        return b.interactionCount - a.interactionCount;
      }
      return b.inPersonCount - a.inPersonCount;
    });

  const totalInteractions = interactions.length;
  const inPersonTotal = interactions.filter(
    (i) => i.type === 'encuentro' || i.type === 'plan' || i.type === 'experiencia'
  ).length;
  const remoteTotal = totalInteractions - inPersonTotal;

  const avgWellbeing =
    totalInteractions > 0
      ? interactions.reduce((acc, i) => acc + i.emotionalWellbeingScore, 0) /
        totalInteractions
      : null;

  const calmTotal = interactions.filter((i) => i.emotionalWellbeingScore >= 7.5).length;
  const tenseTotal = interactions.filter((i) => i.emotionalWellbeingScore <= 4.5).length;
  const neutralTotal = totalInteractions - calmTotal - tenseTotal;

  const feelingBreakdown = {
    calm: calmTotal,
    neutral: neutralTotal,
    tense: tenseTotal,
    total: totalInteractions,
  };

  // Weekly cadence computed from actual date span
  let weeklyCadenceLabel = 'Sin registros aún';
  if (totalInteractions === 1) {
    weeklyCadenceLabel = 'Primer registro';
  } else if (totalInteractions >= 2) {
    const timestamps = interactions
      .map((i) => new Date(`${i.dateKey}T12:00:00`).getTime())
      .filter((t) => !Number.isNaN(t))
      .sort((a, b) => a - b);
    if (timestamps.length >= 2) {
      const spanDays = Math.max(
        7,
        Math.round((timestamps[timestamps.length - 1] - timestamps[0]) / (1000 * 60 * 60 * 24)) + 1
      );
      const perWeek = (totalInteractions / spanDays) * 7;
      weeklyCadenceLabel = `~${perWeek.toFixed(1)} por semana`;
    } else {
      weeklyCadenceLabel = `${totalInteractions} recientes`;
    }
  }

  // Recent chronological activity timeline (up to 6 distinct dates)
  const timelineMap = new Map<
    string,
    { dateKey: string; label: string; count: number; inPerson: number }
  >();
  interactions.forEach((item) => {
    const existing = timelineMap.get(item.dateKey);
    const isInPerson =
      item.type === 'encuentro' || item.type === 'plan' || item.type === 'experiencia'
        ? 1
        : 0;
    if (existing) {
      existing.count += 1;
      existing.inPerson += isInPerson;
    } else {
      timelineMap.set(item.dateKey, {
        dateKey: item.dateKey,
        label: item.dateLabel,
        count: 1,
        inPerson: isInPerson,
      });
    }
  });
  const recentActivityTimeline = Array.from(timelineMap.values())
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
    .slice(-6);

  const globalInitiative = {
    yo: interactions.filter((i) => i.initiative === 'yo').length,
    otra_persona: interactions.filter((i) => i.initiative === 'otra_persona').length,
    mutua: interactions.filter((i) => i.initiative === 'mutua').length,
    knownTotal: interactions.filter((i) => i.initiative !== 'no_especificada').length,
  };

  // Global "Vínculo seguro %" strictly derived from recorded feelings & emotional stability
  let globalSecureBondPct: number | null = null;
  if (totalInteractions > 0 && avgWellbeing !== null) {
    const wellbeingWeight = (avgWellbeing / 10) * 62;
    const calmRatioWeight = (calmTotal / totalInteractions) * 20;
    const lowTensionWeight = (1 - tenseTotal / totalInteractions) * 18;
    globalSecureBondPct = Math.max(
      15,
      Math.min(98, Math.round(wellbeingWeight + calmRatioWeight + lowTensionWeight))
    );
  }

  const calmestPeople = [...personMetrics]
    .filter((pm) => pm.avgWellbeing !== null && pm.avgWellbeing >= 7)
    .sort((a, b) => (b.avgWellbeing ?? 0) - (a.avgWellbeing ?? 0));

  const insights: RelationalInsight[] = [];

  // Insight 1: Initiative imbalance & insecurity check (facts vs perception vs balanced hypothesis)
  const heavyUserInitPeople = personMetrics.filter(
    (pm) => pm.knownInitiativeTotal >= 2 && (pm.userInitiativePct ?? 0) >= 68
  );
  if (heavyUserInitPeople.length > 0) {
    const pm = heavyUserInitPeople[0];
    const hasInsecurity = interactions.some(
      (i) =>
        i.personId === pm.person.id &&
        (i.userFeeling.toLowerCase().includes('insegur') ||
          i.userFeeling.toLowerCase().includes('duda') ||
          i.emotionalWellbeingScore <= 4.5)
    );
    insights.push({
      id: `ins-init-${pm.person.id}`,
      title: `Dinámica de iniciativa con ${pm.person.name}`,
      hecho: `En ${pm.initiativeCounts.yo} de ${pm.knownInitiativeTotal} interacciones con iniciativa registrada, fuiste tú quien propuso o escribió primero.`,
      percepcion: hasInsecurity
        ? 'En al menos una de esas ocasiones expresaste incomodidad, duda o inseguridad.'
        : 'Por ahora no has reportado malestar fuerte, aunque la iniciativa se inclina hacia tu lado.',
      hipotesis:
        'Tomar la iniciativa suele reflejar tu disposición a conectar y no implica automáticamente falta de interés del otro; conviene observar cómo es la calidad y presencia cuando sí comparten.',
      relatedPersonName: pm.person.name,
    });
  } else if (globalInitiative.knownTotal >= 3 && globalInitiative.yo / globalInitiative.knownTotal >= 0.7) {
    insights.push({
      id: 'ins-global-init',
      title: 'Patrón general de iniciativa',
      hecho: `En ${globalInitiative.yo} de ${globalInitiative.knownTotal} interacciones donde quedó registro, tú tomaste la iniciativa.`,
      percepcion:
        'Sostener el primer paso de forma repetida puede desgastar si esperas que la otra persona actúe igual de rápido.',
      hipotesis:
        'Puede ser útil dar pequeños espacios sin proponer para observar qué vínculos responden de forma natural y cuáles dependen solo de tu impulso.',
    });
  }

  // Insight 2: Calmest / restorative bonds
  if (calmestPeople.length > 0) {
    const top = calmestPeople[0];
    insights.push({
      id: `ins-calm-${top.person.id}`,
      title: `Vínculos asociados a mayor calma`,
      hecho: `Con ${top.person.name} registras un bienestar emocional promedio de ${top.avgWellbeing?.toFixed(1)}/10 en ${top.interactionCount} registro(s).`,
      percepcion: `Tus relatos reflejan sensaciones de calma, comodidad o recarga después de compartir.`,
      hipotesis:
        'Identificar qué hace tan llevadera la dinámica con estas personas puede servirte de referencia sobre el tipo de reciprocidad y trato que te hace bien.',
      relatedPersonName: top.person.name,
    });
  }

  // Insight 3: Repeated tension or perceptions
  const tenseInteractions = interactions.filter((i) => i.emotionalWellbeingScore <= 4.5);
  if (tenseInteractions.length >= 2) {
    const withPerceptions = tenseInteractions.filter((i) => Boolean(i.perceptionNote));
    insights.push({
      id: 'ins-tension',
      title: 'Momentos de tensión y lectura emocional',
      hecho: `Has registrado ${tenseInteractions.length} interacción(es) recientes con desgaste, tensión o duda.`,
      percepcion:
        withPerceptions.length > 0
          ? `En ${withPerceptions.length} de ellas aparecieron interpretaciones personales como "${withPerceptions[0].perceptionNote}".`
          : 'El malestar apareció justo después de encuentros o respuestas que no salieron como esperabas.',
      hipotesis:
        'Separar lo que pasó objetivamente de lo que tememos que signifique ayuda a conversar con más claridad y evitar reaccionar desde la suposición.',
    });
  }

  // Cross-domain connections (Relaciones <-> Evolución / Trabajo / Finanzas)
  const crossDomain: CrossDomainInsight[] = [];

  if (interactions.length > 0 && evolution.length > 0) {
    const interactionDates = new Set(interactions.map((i) => i.dateKey));
    const evoOnSocialDays = evolution.filter(
      (e) => e.dateKey && interactionDates.has(e.dateKey)
    );
    if (evoOnSocialDays.length > 0) {
      const avgSocialDayMood =
        evoOnSocialDays.reduce((acc, e) => acc + (e.moodScore ?? e.calm), 0) /
        evoOnSocialDays.length;
      crossDomain.push({
        id: 'cd-mood',
        domain: 'Bienestar y ánimo',
        title: 'Conexión entre tus vínculos y tu estado emocional',
        detail: `En los días con interacciones registradas en Relaciones, tu bienestar anímico general promedia ${avgSocialDayMood.toFixed(1)}/10. Cruzar ambos historiales te mostrará qué encuentros te recargan y cuáles te drenan.`,
      });
    }
  }

  const pendingWorkCount = intentions.filter(
    (i) => !i.completed && i.spaceId === 'trabajo'
  ).length;
  if (pendingWorkCount > 0 && interactions.length > 0) {
    crossDomain.push({
      id: 'cd-work',
      domain: 'Trabajo y energía',
      title: 'Relaciones frente a la carga de Magia Pastelera',
      detail: `Actualmente tienes ${pendingWorkCount} pendientes activos en Trabajo y negocio. Proteger espacios con personas que te generan calma ayuda a compensar la carga mental operativa.`,
    });
  }

  const relMovements = movements.filter(
    (m) =>
      m.spaceName === 'Relaciones y conexiones' ||
      m.spaceName === 'Vida y disfrute'
  );
  if (relMovements.length > 0) {
    const totalSpent = relMovements
      .filter((m) => m.type === 'gasto')
      .reduce((acc, m) => acc + m.amount, 0);
    if (totalSpent > 0) {
      crossDomain.push({
        id: 'cd-finances',
        domain: 'Finanzas',
        title: 'Inversión en planes y encuentros',
        detail: `Llevas $${totalSpent.toLocaleString('es-CO')} COP registrados en salidas y conexiones (${relMovements.length} movimiento(s)). Puedes contrastar ese gasto con el bienestar real que te dejan esos planes.`,
      });
    }
  }

  // Proactive question (thoughtful, contextual, non-intrusive)
  let proactiveQuestion: string | null = null;
  if (heavyUserInitPeople.length > 0) {
    const pm = heavyUserInitPeople[0];
    proactiveQuestion = `Noto que con ${pm.person.name} has tomado la iniciativa en la mayoría de los registros recientes. ¿Sientes que eso te incomoda en este vínculo puntual o reconoces que es un patrón que te pasa con varias personas?`;
  } else if (tenseInteractions.length >= 2) {
    proactiveQuestion =
      'En los últimos momentos tensos que registraste, ¿sientes que hubo algo concreto que no se dijo a tiempo o más bien una expectativa que no se había conversado?';
  } else if (calmestPeople.length > 0 && totalInteractions >= 2) {
    const top = calmestPeople[0];
    proactiveQuestion = `Con ${top.person.name} sueles reportar mayor calma que en otros momentos. ¿Qué hace diferente ese vínculo para que te sientas así?`;
  }

  return {
    totalPeople: people.length,
    totalInteractions,
    inPersonTotal,
    remoteTotal,
    weeklyCadenceLabel,
    avgWellbeing,
    globalSecureBondPct,
    feelingBreakdown,
    recentActivityTimeline,
    globalInitiative,
    personMetrics,
    topTimePeople,
    calmestPeople,
    insights,
    crossDomain,
    proactiveQuestion,
  };
}

export function generateProactiveFollowUpForInteraction(
  extraction: RelationalExtractionResult,
  allPeople: RelationshipPerson[],
  allInteractions: RelationshipInteraction[]
): string | null {
  const { interaction, personName } = extraction;
  const personHistory = allInteractions.filter(
    (i) => i.personId === interaction.personId
  );

  // Only ask proactive questions when truly meaningful (avoid interrogating every message)
  if (interaction.emotionalWellbeingScore <= 4.5 && interaction.perceptionNote) {
    return `Para mirarlo con perspectiva: más allá de esa primera impresión ("${interaction.perceptionNote}"), ¿qué hecho concreto ocurrió y qué otra explicación posible podría existir?`;
  }

  if (
    interaction.initiative === 'yo' &&
    personHistory.filter((i) => i.initiative === 'yo').length >= 1 &&
    interaction.emotionalWellbeingScore <= 5
  ) {
    return `Veo que aquí tomaste la iniciativa y quedó algo de tensión o duda. ¿Te pasa seguido esperar una señal similar de ${personName} para sentirte tranquilo?`;
  }

  if (interaction.type === 'discusion') {
    return `Cuando baje un poco la intensidad, ¿qué te gustaría aclarar con ${personName} desde lo que sentiste y no solo desde la suposición?`;
  }

  if (interaction.emotionalWellbeingScore >= 8.2 && personHistory.length >= 1) {
    return `Se nota que compartir con ${personName} te dejó buena calma. ¿Qué valoras más de cómo fluye la conversación entre ustedes?`;
  }

  if (allPeople.length >= 2 && personHistory.length === 0 && interaction.initiative === 'no_especificada') {
    return null; // Keep first mention effortless, no interrogation
  }

  return null;
}

export interface RelationalQueryReply {
  text: string;
  proactiveQuestion?: string;
}

export function answerRelationalQuery(params: {
  query: string;
  people: RelationshipPerson[];
  interactions: RelationshipInteraction[];
  evolution: EvolutionPoint[];
  intentions: DailyIntention[];
  movements: FinanceMovement[];
  spaces: LifeSpace[];
}): RelationalQueryReply | null {
  const { query, people, interactions, evolution, intentions, movements, spaces } = params;
  const q = normalizeText(query);

  const isRelationalQuery =
    q.includes('relacion') ||
    q.includes('vincul') ||
    q.includes('iniciativa') ||
    q.includes('reciproc') ||
    q.includes('mas tranquilo') ||
    q.includes('personas') ||
    q.includes('repitiendo') ||
    q.includes('comportamiento') ||
    q.includes('conexiones entre') ||
    people.some((p) => q.includes(normalizeText(p.name)));

  if (!isRelationalQuery) return null;

  const eco = analyzeRelationalEcosystem({
    people,
    interactions,
    evolution,
    intentions,
    movements,
    spaces,
  });

  // 1. Specific person query (e.g. "¿Cómo ha evolucionado mi relación con Sebastián?")
  const mentionedPerson = people.find((p) =>
    [p.name, ...(p.aliases ?? [])].some((alias) => q.includes(normalizeText(alias)))
  );

  if (mentionedPerson) {
    const pm = eco.personMetrics.find((m) => m.person.id === mentionedPerson.id);
    const personInts = interactions.filter((i) => i.personId === mentionedPerson.id);

    if (!pm || personInts.length === 0) {
      return {
        text: `Tengo registrado a ${mentionedPerson.name} en Relaciones y conexiones, pero todavía no has compartido interacciones concretas con esa persona. Cuando me cuentes que hablaron o se vieron, empezaré a construir su evolución real.`,
      };
    }

    const initLine =
      pm.knownInitiativeTotal > 0
        ? `En iniciativa: tú ${pm.initiativeCounts.yo}, ${mentionedPerson.name} ${pm.initiativeCounts.otra_persona}, mutua ${pm.initiativeCounts.mutua} (${pm.reciprocityLabel.toLowerCase()}).`
        : 'Aún no hay suficientes datos explícitos sobre quién suele tomar la iniciativa.';

    const latest = personInts[0];
    const perceptionBit = latest.perceptionNote
      ? ` En tu último registro diferencié tu percepción ("${latest.perceptionNote}") de los hechos para mantener objetividad.`
      : '';

    const objectiveNote =
      pm.reciprocityLabel === 'Más iniciativa tuya'
        ? ` Perspectiva objetiva: que tú propongas más no confirma desinterés; mira también cómo te sientes durante el encuentro (${pm.avgWellbeing?.toFixed(1)}/10 de bienestar promedio).`
        : '';

    return {
      text: `Con ${mentionedPerson.name} tienes ${pm.interactionCount} interacción(es) registrada(s) (${pm.evolutionLabel.toLowerCase()}). Bienestar emocional promedio: ${pm.avgWellbeing?.toFixed(1)}/10. ${initLine} Lo más reciente (${latest.dateLabel}): "${latest.factSummary}".${perceptionBit}${objectiveNote}`,
      proactiveQuestion:
        pm.evolutionLabel === 'Con tensión reciente'
          ? `¿Qué crees que ayudaría a destrabar la tensión reciente con ${mentionedPerson.name} sin adelantarte a conclusiones?`
          : undefined,
    };
  }

  // Empty relational memory honest response
  if (people.length === 0 || interactions.length === 0) {
    return {
      text: 'Todavía no tengo interacciones reales registradas en Relaciones y conexiones, así que no voy a inventar conclusiones. Cuéntame aquí con naturalidad cuando hables, salgas o vivas algo con alguien (por ejemplo: "Hoy tomé café con Sebastián, yo lo invité y me sentí muy tranquilo") y empezaré a construir tu memoria relacional automáticamente.',
    };
  }

  // 2. Who makes me feel calmest?
  if (q.includes('tranquil') || q.includes('calma') || q.includes('bienestar')) {
    if (eco.calmestPeople.length === 0) {
      return {
        text: `Con los ${eco.totalInteractions} registro(s) actuales aún no hay un vínculo claramente asociado a calma alta (7+/10). A medida que cuentes cómo te sientes después de compartir con cada persona, lo verás con mucha claridad.`,
      };
    }
    const list = eco.calmestPeople
      .slice(0, 3)
      .map(
        (pm) =>
          `${pm.person.name} (${pm.avgWellbeing?.toFixed(1)}/10 en ${pm.interactionCount} registro${pm.interactionCount === 1 ? '' : 's'})`
      )
      .join(', ');
    return {
      text: `Según tus registros reales, las personas con las que reportas mayor tranquilidad son: ${list}. Más que etiquetar personas, esto muestra qué dinámicas de trato te recargan mejor.`,
      proactiveQuestion: eco.proactiveQuestion ?? undefined,
    };
  }

  // 3. Who usually takes initiative?
  if (q.includes('iniciativa') || q.includes('reciproc')) {
    if (eco.globalInitiative.knownTotal === 0) {
      return {
        text: `Tienes ${eco.totalInteractions} interacción(es) registradas, pero todavía no se ha especificado en ellas quién tomó la iniciativa. Cuando me cuentes algo como "le escribí a..." o "me invitó...", lo iré midiendo automáticamente.`,
      };
    }
    const breakdown = eco.personMetrics
      .filter((pm) => pm.knownInitiativeTotal > 0)
      .slice(0, 4)
      .map(
        (pm) =>
          `${pm.person.name}: tú ${pm.initiativeCounts.yo} / otra persona ${pm.initiativeCounts.otra_persona} / mutua ${pm.initiativeCounts.mutua} (${pm.reciprocityLabel})`
      )
      .join(' · ');

    return {
      text: `Hechos registrados sobre iniciativa (${eco.globalInitiative.knownTotal} interacciones con dato): tú ${eco.globalInitiative.yo}, otra persona ${eco.globalInitiative.otra_persona}, mutua ${eco.globalInitiative.mutua}. Detalle: ${breakdown}. Recuerda que la iniciativa es solo una señal; conviene leerla junto con la calidad del trato cuando sí se encuentran.`,
      proactiveQuestion: eco.proactiveQuestion ?? undefined,
    };
  }

  // 4. Cross-domain connections (relations + mood/energy/work/finances)
  if (
    q.includes('conexiones entre') ||
    q.includes('areas de mi vida') ||
    q.includes('otra area') ||
    (q.includes('relacion') && (q.includes('energia') || q.includes('finanz') || q.includes('trabajo') || q.includes('animo')))
  ) {
    if (eco.crossDomain.length === 0) {
      return {
        text: 'Aún necesito algunos registros más cruzando días en Relaciones con tu ánimo, trabajo o finanzas para mostrarte correlaciones sólidas sin especular. Sigue conversando normalmente aquí y el cruce se activará solo.',
      };
    }
    const summary = eco.crossDomain
      .map((cd) => `${cd.domain}: ${cd.detail}`)
      .join(' ');
    return {
      text: `Esto es lo que se observa al cruzar Relaciones y conexiones con tus otros espacios: ${summary}`,
    };
  }

  // 5. Patterns / repeating behaviors
  const topInsight = eco.insights[0];
  if (topInsight) {
    return {
      text: `Observación basada en tus ${eco.totalInteractions} registro(s) con ${eco.totalPeople} persona(s) — Hecho: ${topInsight.hecho} Percepción registrada: ${topInsight.percepcion} Perspectiva / hipótesis: ${topInsight.hipotesis}`,
      proactiveQuestion: eco.proactiveQuestion ?? undefined,
    };
  }

  return {
    text: `Llevas ${eco.totalInteractions} registro(s) con ${eco.totalPeople} persona(s) en Relaciones y conexiones (bienestar promedio ${eco.avgWellbeing?.toFixed(1) ?? '—'}/10). Con un par de interacciones más podré mostrarte patrones claros de reciprocidad, iniciativa y evolución.`,
  };
}
