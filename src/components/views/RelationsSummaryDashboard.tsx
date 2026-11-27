import React from 'react';
import { Activity, Eye, ShieldCheck, Users } from 'lucide-react';
import { RelationalEcosystemAnalysis } from '../../utils/relationalIntelligence';

interface RelationsSummaryDashboardProps {
  ecosystem: RelationalEcosystemAnalysis;
  isSimulation: boolean;
  onSelectPerson: (personId: string) => void;
  onOpenSimulation: () => void;
}

function getSecureBondLabel(pct: number | null): string {
  if (pct === null) return 'Sin datos aún';
  if (pct >= 78) return 'Alta calma y coherencia';
  if (pct >= 58) return 'En equilibrio';
  return 'Con señales de tensión';
}

export function RelationsSummaryDashboard({
  ecosystem,
  isSimulation,
  onSelectPerson,
  onOpenSimulation,
}: RelationsSummaryDashboardProps) {
  const hasInteractions = ecosystem.totalInteractions > 0;
  const maxTimelineCount = Math.max(
    1,
    ...ecosystem.recentActivityTimeline.map((pt) => pt.count)
  );
  const maxPersonCount = Math.max(
    1,
    ecosystem.topTimePeople[0]?.interactionCount ?? 1
  );

  const inPersonPct = hasInteractions
    ? Math.round((ecosystem.inPersonTotal / ecosystem.totalInteractions) * 100)
    : 0;

  // SVG gauge geometry for "Vínculo seguro"
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const securePct = ecosystem.globalSecureBondPct ?? 0;
  const dashOffset = circumference - (securePct / 100) * circumference;

  const calmPct =
    ecosystem.feelingBreakdown.total > 0
      ? Math.round(
          (ecosystem.feelingBreakdown.calm / ecosystem.feelingBreakdown.total) * 100
        )
      : 0;
  const neutralPct =
    ecosystem.feelingBreakdown.total > 0
      ? Math.round(
          (ecosystem.feelingBreakdown.neutral / ecosystem.feelingBreakdown.total) * 100
        )
      : 0;
  const tensePct =
    ecosystem.feelingBreakdown.total > 0
      ? Math.round(
          (ecosystem.feelingBreakdown.tense / ecosystem.feelingBreakdown.total) * 100
        )
      : 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#768482]">
          {isSimulation
            ? 'Resumen visual de tus vínculos · Simulación'
            : 'Resumen visual de tus vínculos'}
        </p>
        {!hasInteractions && !isSimulation && (
          <button
            type="button"
            onClick={onOpenSimulation}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7D71A8] hover:underline cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Ver este panel con datos de simulación</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 1. FRECUENCIA DE INTERACCIÓN */}
        <article className="bg-[#FAFBFB] border border-[#E5EAE8] rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#4E5D5B]">
                <Activity className="w-4 h-4 text-[#135D66]" />
                <span>Frecuencia de interacción</span>
              </div>
              <span className="text-[11px] font-medium text-[#135D66] bg-[#ECF4F5] px-2 py-0.5 rounded-md tabular-nums">
                {ecosystem.weeklyCadenceLabel}
              </span>
            </div>

            <div className="flex items-baseline gap-2.5">
              <span className="text-3xl font-semibold tracking-tight font-mono tabular-nums text-[#172121]">
                {ecosystem.totalInteractions}
              </span>
              <span className="text-xs text-[#768482]">
                {ecosystem.totalInteractions === 1
                  ? 'interacción registrada'
                  : 'interacciones registradas'}
              </span>
            </div>

            {/* Presencial vs Remoto proportion */}
            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-[#E9EFED] overflow-hidden flex">
                {hasInteractions ? (
                  <>
                    <div
                      className="bg-[#135D66] transition-all"
                      style={{ width: `${inPersonPct}%` }}
                    />
                    <div
                      className="bg-[#9BB6BA] transition-all"
                      style={{ width: `${100 - inPersonPct}%` }}
                    />
                  </>
                ) : null}
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#52605E] font-mono tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#135D66]" />
                  Presenciales: {ecosystem.inPersonTotal}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#9BB6BA]" />
                  Chats/llam.: {ecosystem.remoteTotal}
                </span>
              </div>
            </div>
          </div>

          {/* Mini rhythm bar chart across recent recorded dates */}
          {ecosystem.recentActivityTimeline.length > 0 ? (
            <div className="pt-3 border-t border-[#E5EAE8] space-y-1.5">
              <p className="text-[11px] text-[#768482]">Ritmo reciente</p>
              <div className="grid grid-cols-6 gap-1.5 items-end h-12">
                {ecosystem.recentActivityTimeline.map((pt) => {
                  const heightPct = Math.max(24, Math.round((pt.count / maxTimelineCount) * 100));
                  return (
                    <div
                      key={pt.dateKey}
                      className="flex flex-col items-center gap-1 h-full justify-end"
                      title={`${pt.label}: ${pt.count} interacción(es)`}
                    >
                      <div className="w-full flex items-end justify-center flex-1">
                        <div
                          className={`w-full max-w-[22px] rounded-t-md transition-all ${
                            pt.inPerson > 0 ? 'bg-[#135D66]' : 'bg-[#A6BFC2]'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-[#768482] tabular-nums truncate w-full text-center">
                        {pt.label.split(' ')[0]}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-[#768482] pt-3 border-t border-[#E5EAE8]">
              Aquí verás tu ritmo de encuentros y conversaciones con el paso de las semanas.
            </p>
          )}
        </article>

        {/* 2. PERSONAS CON LAS QUE PASAS MÁS TIEMPO */}
        <article className="bg-[#FAFBFB] border border-[#E5EAE8] rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#4E5D5B]">
                <Users className="w-4 h-4 text-[#135D66]" />
                <span>Con quienes pasas más tiempo</span>
              </div>
              <span className="text-[11px] text-[#768482] font-mono tabular-nums">
                {ecosystem.totalPeople} {ecosystem.totalPeople === 1 ? 'persona' : 'personas'}
              </span>
            </div>

            {ecosystem.topTimePeople.length === 0 ? (
              <div className="py-5 space-y-1.5">
                <p className="text-sm font-medium text-[#172121]">Sin registros aún</p>
                <p className="text-xs text-[#768482] leading-relaxed">
                  Cuando cuentes con quién te ves o hablas en Inicio, aquí aparecerán las personas más presentes en tu rutina.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {ecosystem.topTimePeople.slice(0, 3).map((pm) => {
                  const widthPct = Math.max(
                    16,
                    Math.round((pm.interactionCount / maxPersonCount) * 100)
                  );
                  return (
                    <button
                      key={pm.person.id}
                      type="button"
                      onClick={() => onSelectPerson(pm.person.id)}
                      className="w-full text-left group space-y-1.5 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-[#ECF4F5] text-[#135D66] flex items-center justify-center text-[11px] font-semibold shrink-0">
                            {pm.person.name.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="text-xs font-medium text-[#172121] group-hover:text-[#135D66] truncate transition-colors">
                            {pm.person.name}
                          </span>
                          <span className="text-[10px] text-[#768482] truncate">
                            {pm.person.kind}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono tabular-nums text-[#4E5D5B] shrink-0">
                          {pm.inPersonCount} enc. · {pm.interactionCount} tot.
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#E9EFED] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#135D66] group-hover:bg-[#0E4950] transition-all"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <p className="text-[11px] text-[#768482] pt-3 border-t border-[#E5EAE8]">
            {ecosystem.topTimePeople.length > 0
              ? 'Haz clic en una persona para abrir su historial y patrones.'
              : 'Ordenado por encuentros presenciales e interacciones registradas.'}
          </p>
        </article>

        {/* 3. INDICADOR DE VÍNCULO SEGURO (BASADO EN SENTIMIENTOS) */}
        <article className="bg-[#FAFBFB] border border-[#E5EAE8] rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#4E5D5B]">
                <ShieldCheck className="w-4 h-4 text-[#5E8371]" />
                <span>Indicador de vínculo seguro</span>
              </div>
              <span className="text-[11px] font-medium text-[#5E8371]">
                {getSecureBondLabel(ecosystem.globalSecureBondPct)}
              </span>
            </div>

            <div className="flex items-center gap-4">
              {/* Minimalist SVG radial ring */}
              <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
                  <circle
                    cx="40"
                    cy="40"
                    r={radius}
                    fill="none"
                    stroke="#E9EFED"
                    strokeWidth="6"
                  />
                  {ecosystem.globalSecureBondPct !== null && (
                    <circle
                      cx="40"
                      cy="40"
                      r={radius}
                      fill="none"
                      stroke="#5E8371"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                    />
                  )}
                </svg>
                <span className="absolute text-base font-semibold font-mono tabular-nums text-[#172121]">
                  {ecosystem.globalSecureBondPct !== null
                    ? `${ecosystem.globalSecureBondPct}%`
                    : '—'}
                </span>
              </div>

              {/* Sentiment distribution from historical interactions */}
              <div className="flex-1 min-w-0 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[#4E5D5B]">
                    <span className="w-2 h-2 rounded-full bg-[#5E8371]" />
                    Calma y bienestar
                  </span>
                  <span className="font-mono tabular-nums text-[#172121]">
                    {hasInteractions ? `${calmPct}%` : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[#4E5D5B]">
                    <span className="w-2 h-2 rounded-full bg-[#7A90A0]" />
                    Neutral
                  </span>
                  <span className="font-mono tabular-nums text-[#172121]">
                    {hasInteractions ? `${neutralPct}%` : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[#4E5D5B]">
                    <span className="w-2 h-2 rounded-full bg-[#7D71A8]" />
                    Tensión o duda
                  </span>
                  <span className="font-mono tabular-nums text-[#172121]">
                    {hasInteractions ? `${tensePct}%` : '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#768482] pt-3 border-t border-[#E5EAE8] leading-relaxed">
            Calculado a partir de los sentimientos registrados (calma, consistencia y baja ansiedad).
          </p>
        </article>
      </div>
    </div>
  );
}
