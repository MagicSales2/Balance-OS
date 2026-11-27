import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Download,
  FileText,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DailyIntention,
  EvolutionPoint,
  LifeSpace,
  MoodOption,
  UserPreferences,
} from '../../types/balance';
import {
  ALL_MOOD_OPTIONS,
  analyzeMoodPatterns,
  buildClinicalSummaryReport,
  formatCurrentDateMeta,
  getMoodCategory,
  getMoodDisplayLabel,
  getMoodScore,
  getMoodToneStyles,
} from '../../utils/moodAnalytics';
import { Modal } from '../ui/Modal';

interface EvolutionViewProps {
  points: EvolutionPoint[];
  preferences: UserPreferences;
  spaces: LifeSpace[];
  intentions: DailyIntention[];
  onAddPoint: (point: EvolutionPoint) => void;
  onDeletePoint: (id: string) => void;
  onAskAi: (prompt: string) => void;
}

export function EvolutionView({
  points,
  preferences,
  spaces,
  intentions,
  onAddPoint,
  onDeletePoint,
  onAskAi,
}: EvolutionViewProps) {
  const [visibleSeries, setVisibleSeries] = useState({
    physical: true,
    mental: true,
    calm: true,
    mood: true,
  });
  const [logOpen, setLogOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);

  const [newMood, setNewMood] = useState<MoodOption>('Neutral');
  const [newCustomMood, setNewCustomMood] = useState('');
  const [newPhysical, setNewPhysical] = useState(6);
  const [newMental, setNewMental] = useState(6);
  const [newCalm, setNewCalm] = useState(6);
  const [newContextNote, setNewContextNote] = useState('');
  const [newReflection, setNewReflection] = useState('');
  const [showNoteField, setShowNoteField] = useState(false);

  const hasPoints = points.length > 0;

  const analysis = useMemo(
    () => analyzeMoodPatterns(points, intentions, spaces),
    [points, intentions, spaces]
  );

  const clinicalReportText = useMemo(
    () =>
      buildClinicalSummaryReport({
        points,
        preferences,
        spaces,
        intentions,
      }),
    [points, preferences, spaces, intentions]
  );

  const avgPhysical =
    analysis.avgPhysical !== null ? analysis.avgPhysical.toFixed(1) : '—';
  const avgMental =
    analysis.avgMental !== null ? analysis.avgMental.toFixed(1) : '—';
  const avgCalm = analysis.avgCalm !== null ? analysis.avgCalm.toFixed(1) : '—';
  const avgMood =
    analysis.avgMoodScore !== null ? analysis.avgMoodScore.toFixed(1) : '—';

  const svgW = 760;
  const svgH = 240;
  const padX = 36;
  const padY = 24;
  const innerW = svgW - padX * 2;
  const innerH = svgH - padY * 2;

  const getCoords = (getter: (p: EvolutionPoint) => number) => {
    return points.map((p, idx) => {
      const x =
        points.length === 1
          ? padX + innerW / 2
          : padX + (idx / (points.length - 1)) * innerW;
      const val = Math.max(1, Math.min(10, getter(p)));
      const y = padY + innerH - ((val - 1) / 9) * innerH;
      return { x, y, val, label: p.dateLabel };
    });
  };

  const toPolyline = (coords: { x: number; y: number }[]) =>
    coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

  const physicalCoords = getCoords((p) => p.physical);
  const mentalCoords = getCoords((p) => p.mental);
  const calmCoords = getCoords((p) => p.calm);
  const moodCoords = getCoords(
    (p) => p.moodScore ?? getMoodScore(p.mood, p.customMoodText)
  );

  const handleSelectNewMood = (mood: MoodOption) => {
    setNewMood(mood);
    const suggestedScore = Math.round(getMoodScore(mood, newCustomMood));
    setNewCalm(Math.max(1, Math.min(10, suggestedScore)));
  };

  const handleLogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const meta = formatCurrentDateMeta();
    const score = getMoodScore(newMood, newCustomMood);
    const moodText = getMoodDisplayLabel(newMood, newCustomMood);

    onAddPoint({
      id: `ev-${Date.now()}`,
      dateKey: meta.dateKey,
      dateLabel: meta.dateLabel,
      fullDate: meta.fullDate,
      timestamp: meta.timestamp,
      physical: newPhysical,
      mental: newMental,
      calm: newCalm,
      mood: newMood,
      customMoodText: newMood === 'Otro' ? newCustomMood.trim() : undefined,
      moodScore: score,
      contextNote: newContextNote.trim() || undefined,
      reflection:
        newReflection.trim() || `Estado de ánimo registrado: ${moodText}.`,
      completedTasksSnapshot: intentions.filter((i) => i.completed).length,
      source: 'registro_evolucion',
    });

    setNewMood('Neutral');
    setNewCustomMood('');
    setNewContextNote('');
    setNewReflection('');
    setShowNoteField(false);
    setLogOpen(false);
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(clinicalReportText);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2200);
    } catch {
      setCopiedReport(false);
    }
  };

  const handleDownloadReport = () => {
    const meta = formatCurrentDateMeta();
    const blob = new Blob([clinicalReportText], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `balance-os-seguimiento-emocional-${meta.dateKey}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E5EAE8]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172121]">
            Mi evolución
          </h1>
          <p className="text-sm text-[#52605E] mt-1">
            {hasPoints
              ? `${points.length} registro(s) en tu historial de bienestar y ánimo`
              : 'Sin registros históricos previos'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasPoints && (
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E5EAE8] text-xs font-medium text-[#172121] hover:border-[#135D66] hover:text-[#135D66] transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Resumen para especialista</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setLogOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar momento</span>
          </button>
        </div>
      </div>

      {/* Averages strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5EAE8] rounded-2xl p-5">
          <p className="text-xs text-[#768482]">Energía física media</p>
          <p className="mt-1 text-2xl font-semibold text-[#135D66] tabular-nums">
            {avgPhysical}{' '}
            <span className="text-sm font-normal text-[#768482]">/ 10</span>
          </p>
        </div>

        <div className="bg-white border border-[#E5EAE8] rounded-2xl p-5">
          <p className="text-xs text-[#768482]">Energía mental media</p>
          <p className="mt-1 text-2xl font-semibold text-[#5E8371] tabular-nums">
            {avgMental}{' '}
            <span className="text-sm font-normal text-[#768482]">/ 10</span>
          </p>
        </div>

        <div className="bg-white border border-[#E5EAE8] rounded-2xl p-5">
          <p className="text-xs text-[#768482]">Calma emocional media</p>
          <p className="mt-1 text-2xl font-semibold text-[#7D71A8] tabular-nums">
            {avgCalm}{' '}
            <span className="text-sm font-normal text-[#768482]">/ 10</span>
          </p>
        </div>

        <div className="bg-white border border-[#E5EAE8] rounded-2xl p-5">
          <p className="text-xs text-[#768482]">Ánimo predominante</p>
          <p className="mt-1 text-lg font-semibold text-[#A66A3E] truncate">
            {analysis.predominantMood ? analysis.predominantMood.label : '—'}
          </p>
          <p className="text-xs text-[#768482] font-mono tabular-nums mt-0.5">
            Índice {avgMood} / 10
          </p>
        </div>
      </section>

      {!hasPoints ? (
        <section className="bg-white border border-[#E5EAE8] rounded-2xl p-12 text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-[#ECF4F5] text-[#135D66] flex items-center justify-center mx-auto">
            <Activity className="w-5 h-5" />
          </div>
          <p className="text-base font-medium text-[#172121]">
            Aún no hay registros de evolución
          </p>
          <p className="text-sm text-[#52605E] max-w-lg mx-auto">
            Cada vez que marques tu estado de ánimo en Inicio o registres un momento aquí, se guardará en tu historial para detectar patrones, ayudarte con tus metas y generar un resumen útil para tu psicólogo o psiquiatra.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setLogOpen(true)}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-[#135D66] text-white hover:bg-[#0E4950] cursor-pointer"
            >
              Registrar mi primer momento
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Visual trend chart */}
          <section className="bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-[#172121]">
                Tendencia histórica
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setVisibleSeries((s) => ({ ...s, physical: !s.physical }))
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    visibleSeries.physical
                      ? 'bg-[#ECF4F5] border-[#135D66]/30 text-[#135D66]'
                      : 'bg-white border-[#E5EAE8] text-[#768482]'
                  }`}
                >
                  Energía física
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setVisibleSeries((s) => ({ ...s, mental: !s.mental }))
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    visibleSeries.mental
                      ? 'bg-[#EEF4F0] border-[#5E8371]/30 text-[#5E8371]'
                      : 'bg-white border-[#E5EAE8] text-[#768482]'
                  }`}
                >
                  Energía mental
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setVisibleSeries((s) => ({ ...s, calm: !s.calm }))
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    visibleSeries.calm
                      ? 'bg-[#F3F1F8] border-[#7D71A8]/30 text-[#7D71A8]'
                      : 'bg-white border-[#E5EAE8] text-[#768482]'
                  }`}
                >
                  Calma emocional
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setVisibleSeries((s) => ({ ...s, mood: !s.mood }))
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    visibleSeries.mood
                      ? 'bg-[#F8F1EB] border-[#C07A4B]/35 text-[#A66A3E]'
                      : 'bg-white border-[#E5EAE8] text-[#768482]'
                  }`}
                >
                  Estado de ánimo
                </button>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full min-w-[540px] h-auto"
                role="img"
                aria-label="Gráfico histórico de energía y estado de ánimo"
              >
                {[2, 4, 6, 8, 10].map((tick) => {
                  const y = padY + innerH - ((tick - 1) / 9) * innerH;
                  return (
                    <g key={tick}>
                      <line
                        x1={padX}
                        y1={y}
                        x2={svgW - padX}
                        y2={y}
                        stroke="#EDF1F0"
                        strokeWidth="1"
                      />
                      <text
                        x={padX - 10}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-[#768482] text-[11px] font-mono"
                      >
                        {tick}
                      </text>
                    </g>
                  );
                })}

                {visibleSeries.physical && points.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#135D66"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={toPolyline(physicalCoords)}
                  />
                )}
                {visibleSeries.mental && points.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#5E8371"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={toPolyline(mentalCoords)}
                  />
                )}
                {visibleSeries.calm && points.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#7D71A8"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={toPolyline(calmCoords)}
                  />
                )}
                {visibleSeries.mood && points.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#C07A4B"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={toPolyline(moodCoords)}
                  />
                )}

                {points.map((p, idx) => {
                  const x = physicalCoords[idx].x;
                  const moodLabel = getMoodDisplayLabel(p.mood, p.customMoodText);
                  return (
                    <g key={p.id}>
                      {visibleSeries.physical && (
                        <circle
                          cx={physicalCoords[idx].x}
                          cy={physicalCoords[idx].y}
                          r="4"
                          fill="#FFFFFF"
                          stroke="#135D66"
                          strokeWidth="2.5"
                        >
                          <title>{`${p.fullDate} · Física ${p.physical}/10`}</title>
                        </circle>
                      )}
                      {visibleSeries.mental && (
                        <circle
                          cx={mentalCoords[idx].x}
                          cy={mentalCoords[idx].y}
                          r="4"
                          fill="#FFFFFF"
                          stroke="#5E8371"
                          strokeWidth="2.5"
                        >
                          <title>{`${p.fullDate} · Mental ${p.mental}/10`}</title>
                        </circle>
                      )}
                      {visibleSeries.calm && (
                        <circle
                          cx={calmCoords[idx].x}
                          cy={calmCoords[idx].y}
                          r="4"
                          fill="#FFFFFF"
                          stroke="#7D71A8"
                          strokeWidth="2.5"
                        >
                          <title>{`${p.fullDate} · Calma ${p.calm}/10`}</title>
                        </circle>
                      )}
                      {visibleSeries.mood && (
                        <circle
                          cx={moodCoords[idx].x}
                          cy={moodCoords[idx].y}
                          r="4.5"
                          fill="#FFFFFF"
                          stroke="#C07A4B"
                          strokeWidth="2.5"
                        >
                          <title>{`${p.fullDate} · Ánimo: ${moodLabel}`}</title>
                        </circle>
                      )}
                      <text
                        x={x}
                        y={svgH - 4}
                        textAnchor="middle"
                        className="fill-[#768482] text-[11px]"
                      >
                        {p.dateLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </section>

          {/* Mood distribution + AI Patterns & Professional Support */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-5 bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#172121]">
                  Estados de ánimo
                </h2>
                <span className="text-xs text-[#768482] tabular-nums">
                  {analysis.totalEntries} registro(s)
                </span>
              </div>

              <div className="space-y-3">
                {analysis.distribution.map((item) => {
                  const tone = getMoodToneStyles(item.category);
                  return (
                    <div key={item.mood} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-medium text-[#172121]">
                          {item.label}
                        </span>
                        <span className="font-mono text-[#768482] tabular-nums">
                          {item.count} · {item.percentage}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#F1F4F3] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${tone.bar}`}
                          style={{ width: `${Math.max(item.percentage, 6)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="lg:col-span-7 bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#135D66]" />
                  <h2 className="text-base font-semibold text-[#172121]">
                    Patrones y guía para tus metas
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onAskAi(
                      'Analiza mis patrones de estado de ánimo y dime cómo mejorar y avanzar en mis metas'
                    )
                  }
                  className="text-xs font-medium text-[#135D66] hover:underline self-start sm:self-auto cursor-pointer"
                >
                  Analizar con el asistente
                </button>
              </div>

              <p className="text-sm text-[#52605E]">{analysis.recentTrendLabel}</p>

              {analysis.patterns.length > 0 && (
                <div className="divide-y divide-[#EFF2F1]">
                  {analysis.patterns.map((pat) => (
                    <div key={pat.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <p
                        className={`text-sm font-medium ${
                          pat.kind === 'cuidado' ? 'text-[#A66A3E]' : 'text-[#172121]'
                        }`}
                      >
                        {pat.title}
                      </p>
                      <p className="text-xs text-[#52605E] leading-relaxed">
                        {pat.detail}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {analysis.recommendedActions.length > 0 && (
                <div className="pt-2 border-t border-[#EFF2F1] space-y-2">
                  <p className="text-xs font-medium text-[#768482]">
                    Acciones sugeridas
                  </p>
                  <ul className="space-y-1.5 text-xs text-[#4E5D5B]">
                    {analysis.recommendedActions.map((act, idx) => (
                      <li key={idx} className="leading-relaxed">
                        • {act}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-2 border-t border-[#EFF2F1] flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#768482]">
                  ¿Llevas proceso con psicólogo o psiquiatra?
                </p>
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7D71A8] hover:underline cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Ver y exportar resumen para consulta</span>
                </button>
              </div>
            </section>
          </div>

          {/* Personal log history */}
          <section className="bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#172121]">
              Bitácora reciente
            </h2>

            <div className="divide-y divide-[#EFF2F1]">
              {[...points].reverse().map((p) => {
                const moodLabel = getMoodDisplayLabel(p.mood, p.customMoodText);
                const category = getMoodCategory(p.mood, p.customMoodText);
                const tone = getMoodToneStyles(category);
                const score = (
                  p.moodScore ?? getMoodScore(p.mood, p.customMoodText)
                ).toFixed(1);

                return (
                  <div
                    key={p.id}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3 group"
                  >
                    <div className="space-y-1.5 max-w-2xl min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-medium text-[#768482]">
                          {p.fullDate}
                        </span>
                        <span className="text-[#CBD5D3]" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md font-medium ${tone.bg} ${tone.text}`}
                        >
                          {moodLabel}
                        </span>
                        {p.source === 'checkin_inicio' && (
                          <span className="text-[11px] text-[#768482]">
                            Check-in desde Inicio
                          </span>
                        )}
                      </div>

                      {p.contextNote && (
                        <p className="text-xs text-[#4E5D5B]">
                          Contexto: {p.contextNote}
                        </p>
                      )}
                      <p className="text-sm text-[#172121] leading-relaxed">
                        {p.reflection}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums font-mono">
                        <span className="text-[#135D66]">Física {p.physical}/10</span>
                        <span className="text-[#5E8371]">Mental {p.mental}/10</span>
                        <span className="text-[#7D71A8]">Calma {p.calm}/10</span>
                        <span className="text-[#A66A3E]">Ánimo {score}/10</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeletePoint(p.id)}
                        aria-label="Eliminar registro"
                        className="p-1.5 rounded-lg text-[#9AA7A5] hover:text-[#B4534B] hover:bg-[#FDF2F2] opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* Modal: Registrar momento */}
      <Modal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        title="Registrar momento"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleLogSubmit} className="space-y-5">
          {/* Estado de ánimo */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium">
              <label className="text-[#4E5D5B]">Estado de ánimo</label>
              <span className="text-[#7D71A8]">
                {getMoodDisplayLabel(newMood, newCustomMood)}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_MOOD_OPTIONS.map((option) => {
                const active = option === newMood;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleSelectNewMood(option)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#F3F1F8] text-[#7D71A8]'
                        : 'bg-[#F7F8F7] text-[#52605E] hover:bg-[#EEF1F0]'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
            {newMood === 'Otro' && (
              <input
                type="text"
                value={newCustomMood}
                onChange={(e) => setNewCustomMood(e.target.value)}
                placeholder="Describe brevemente cómo te sientes..."
                className="w-full px-3 py-2 text-xs bg-[#F7F8F7] border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#7D71A8] focus:bg-white"
              />
            )}
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium">
              <label className="text-[#4E5D5B]">Energía física</label>
              <span className="font-mono text-[#135D66] tabular-nums">
                {newPhysical} / 10
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={newPhysical}
              onChange={(e) => setNewPhysical(Number(e.target.value))}
              className="w-full accent-[#135D66]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium">
              <label className="text-[#4E5D5B]">Energía mental</label>
              <span className="font-mono text-[#5E8371] tabular-nums">
                {newMental} / 10
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={newMental}
              onChange={(e) => setNewMental(Number(e.target.value))}
              className="w-full accent-[#5E8371]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium">
              <label className="text-[#4E5D5B]">Calma emocional</label>
              <span className="font-mono text-[#7D71A8] tabular-nums">
                {newCalm} / 10
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={newCalm}
              onChange={(e) => setNewCalm(Number(e.target.value))}
              className="w-full accent-[#7D71A8]"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowNoteField((v) => !v)}
            className="text-xs text-[#135D66] hover:underline cursor-pointer"
          >
            {showNoteField
              ? 'Ocultar contexto y nota'
              : '+ Añadir qué influyó o una nota breve'}
          </button>

          {showNoteField && (
            <div className="space-y-2.5">
              <input
                type="text"
                value={newContextNote}
                onChange={(e) => setNewContextNote(e.target.value)}
                placeholder="¿Qué influyó hoy? (ej. carga laboral, sueño, caminata...)"
                className="w-full px-3.5 py-2 text-xs border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
              />
              <textarea
                rows={2}
                value={newReflection}
                onChange={(e) => setNewReflection(e.target.value)}
                placeholder="Nota breve o algo que te ayudó hoy..."
                className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => setLogOpen(false)}
              className="px-3.5 py-2 text-xs font-medium text-[#52605E] hover:text-[#172121] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#135D66] text-white rounded-xl hover:bg-[#0E4950] transition-colors cursor-pointer"
            >
              Guardar registro
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Resumen para psicólogo o psiquiatra */}
      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Resumen para psicólogo o psiquiatra"
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#52605E] leading-relaxed">
            Resumen estructurado con tus registros reales de estado de ánimo, energía, patrones y notas. Está pensado como herramienta de apoyo para compartir en consulta profesional.
          </p>

          <pre className="w-full max-h-[50vh] overflow-y-auto whitespace-pre-wrap text-xs font-mono text-[#172121] bg-[#F7F8F7] border border-[#E5EAE8] rounded-xl p-4 leading-relaxed">
            {clinicalReportText}
          </pre>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleCopyReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E5EAE8] bg-white text-xs font-medium text-[#172121] hover:border-[#135D66] hover:text-[#135D66] transition-colors cursor-pointer"
            >
              {copiedReport ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#5E8371]" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar resumen</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Descargar (.txt)</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
