import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  Edit3,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { DiaryEntry, MoodOption, RecordOrigin } from '../../types/balance';
import { CompactUserMemory } from '../../utils/aiMemoryEngine';
import { formatCurrentDateMeta } from '../../utils/moodAnalytics';
import { Modal } from '../ui/Modal';

interface DiaryViewProps {
  entries: DiaryEntry[];
  memory: CompactUserMemory;
  onRefreshTodayDiary: () => void;
  onAddEntry: (entry: DiaryEntry) => void;
  onUpdateEntry: (updated: DiaryEntry) => void;
  onDeleteEntry: (id: string) => void;
  onAskAi: (prompt: string) => void;
}

const ORIGIN_META: Record<RecordOrigin, { label: string; className: string }> = {
  manual: { label: 'Manual', className: 'bg-[#F2F5F4] text-[#4E5D5B]' },
  conversacional: { label: 'Conversacional', className: 'bg-[#ECF4F5] text-[#135D66]' },
  ia: { label: 'Generado por IA', className: 'bg-[#F3F1F8] text-[#7D71A8]' },
  importado: { label: 'Importado', className: 'bg-[#FBF6EC] text-[#9A743B]' },
};

const MOOD_CHOICES: MoodOption[] = [
  'Muy bien',
  'Bien',
  'Neutral',
  'Cansado',
  'Estresado',
  'Ansioso',
  'Triste',
  'Frustrado',
  'Algo desanimado',
];

function formatDateKeyLabel(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return dateKey;
  const raw = d.toLocaleDateString('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function DiaryView({
  entries,
  memory,
  onRefreshTodayDiary,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onAskAi,
}: DiaryViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftSummary, setDraftSummary] = useState('');
  const [draftPersonalNote, setDraftPersonalNote] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [originFilter, setOriginFilter] = useState<'todos' | RecordOrigin>('todos');
  const [copied, setCopied] = useState(false);

  // Manual entry modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newDateKey, setNewDateKey] = useState(() => formatCurrentDateMeta().dateKey);
  const [newMood, setNewMood] = useState<string>('Bien');
  const [newSummary, setNewSummary] = useState('');
  const [newHighlightsText, setNewHighlightsText] = useState('');
  const [newPersonalNote, setNewPersonalNote] = useState('');

  const sortedEntries = useMemo(() => {
    return [...entries]
      .filter((entry) => {
        if (originFilter === 'todos') return true;
        const resolvedOrigin: RecordOrigin =
          entry.origin ?? (entry.aiGenerated ? 'ia' : 'manual');
        return resolvedOrigin === originFilter;
      })
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [entries, originFilter]);

  const hasEntries = entries.length > 0;

  const startEditing = (entry: DiaryEntry) => {
    setEditingId(entry.id);
    setDraftSummary(entry.summary);
    setDraftPersonalNote(entry.personalNote ?? '');
    setConfirmDeleteId(null);
  };

  const saveEditing = (entry: DiaryEntry) => {
    const timeStr = new Date().toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    onUpdateEntry({
      ...entry,
      summary: draftSummary.trim() || entry.summary,
      personalNote: draftPersonalNote.trim() || undefined,
      updatedAt: timeStr,
    });
    setEditingId(null);
  };

  const handleOpenManualModal = () => {
    setNewDateKey(formatCurrentDateMeta().dateKey);
    setNewMood('Bien');
    setNewSummary('');
    setNewHighlightsText('');
    setNewPersonalNote('');
    setCreateOpen(true);
  };

  const handleCreateManualEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSummary.trim()) return;
    const timeStr = new Date().toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const highlights = newHighlightsText
      .split('\n')
      .map((line) => line.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean)
      .slice(0, 6);

    onAddEntry({
      id: `diary-manual-${Date.now()}`,
      dateKey: newDateKey || formatCurrentDateMeta().dateKey,
      dateLabel: formatDateKeyLabel(newDateKey || formatCurrentDateMeta().dateKey),
      updatedAt: timeStr,
      summary: newSummary.trim(),
      highlights,
      chatTopics: [],
      moodLabel: newMood || undefined,
      personalNote: newPersonalNote.trim() || undefined,
      aiGenerated: false,
      origin: 'manual',
    });

    setCreateOpen(false);
  };

  const buildExportText = () => {
    const lines: string[] = [];
    lines.push('BALANCE OS — MI DIARIO PERSONAL');
    lines.push(
      'Resumen diario generado a partir de tus registros reales y conversaciones.'
    );
    lines.push('------------------------------------------------------------');
    sortedEntries.forEach((entry) => {
      const originKey: RecordOrigin = entry.origin ?? (entry.aiGenerated ? 'ia' : 'manual');
      lines.push(
        `\n${entry.dateLabel} (actualizado ${entry.updatedAt} · ${ORIGIN_META[originKey].label})`
      );
      if (entry.moodLabel) lines.push(`Ánimo: ${entry.moodLabel}`);
      if (entry.energyNote) lines.push(`Energía: ${entry.energyNote}`);
      if (entry.productivityNote)
        lines.push(`Productividad: ${entry.productivityNote}`);
      lines.push(`Resumen: ${entry.summary}`);
      if (entry.highlights.length > 0) {
        lines.push('Lo más relevante:');
        entry.highlights.forEach((h) => lines.push(`  • ${h}`));
      }
      if (entry.personalNote) {
        lines.push(`Nota personal: ${entry.personalNote}`);
      }
    });
    return lines.join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildExportText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const meta = formatCurrentDateMeta();
    const blob = new Blob([buildExportText()], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `balance-os-diario-${meta.dateKey}.txt`;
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
            Mi diario
          </h1>
          <p className="text-sm text-[#52605E] mt-1">
            {hasEntries
              ? `${entries.length} entrada(s) registrada(s) entre notas manuales y resúmenes diarios`
              : 'Escribe tu día manualmente o deja que Balance OS lo resuma a partir de tu actividad'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasEntries && (
            <>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E5EAE8] text-xs font-medium text-[#4E5D5B] hover:border-[#135D66] hover:text-[#135D66] transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#5E8371]" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E5EAE8] text-xs font-medium text-[#4E5D5B] hover:border-[#135D66] hover:text-[#135D66] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Descargar</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleOpenManualModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E5EAE8] text-xs font-medium text-[#135D66] hover:border-[#135D66] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nueva entrada</span>
          </button>
          <button
            type="button"
            onClick={onRefreshTodayDiary}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Resumir hoy</span>
          </button>
        </div>
      </div>

      {/* Compact grounded memory overview strip */}
      <section className="bg-white border border-[#E5EAE8] rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#135D66]" />
            <h2 className="text-sm font-semibold text-[#172121]">
              Memoria compacta activa para la IA
            </h2>
          </div>
          <p className="text-xs text-[#52605E] leading-relaxed">
            La IA consulta únicamente tus resúmenes diarios, métricas reales y áreas a fortalecer ({memory.moodHistory.totalEntries} registros de ánimo · {entries.length} entradas en diario · ~{memory.estimatedContextTokens} tokens de contexto).
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onAskAi(
              'Con base en mi diario y mis datos reales, ¿qué áreas débiles debo cuidar y qué estrategia me recomiendas?'
            )
          }
          className="px-3.5 py-2 rounded-xl bg-[#ECF4F5] text-[#135D66] text-xs font-medium hover:bg-[#DFEEF0] transition-colors whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
        >
          Pedir estrategia con mi historial
        </button>
      </section>

      {/* Origin filter */}
      {hasEntries && (
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'todos', label: 'Todos los orígenes' },
              { id: 'manual', label: 'Manual' },
              { id: 'ia', label: 'Generado por IA' },
              { id: 'conversacional', label: 'Conversacional' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setOriginFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                originFilter === f.id
                  ? 'bg-[#ECF4F5] text-[#135D66]'
                  : 'bg-white border border-[#E5EAE8] text-[#52605E] hover:text-[#172121]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {!hasEntries ? (
        <section className="bg-white border border-[#E5EAE8] rounded-2xl p-12 text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-[#ECF4F5] text-[#135D66] flex items-center justify-center mx-auto">
            <BookOpen className="w-5 h-5" />
          </div>
          <p className="text-base font-medium text-[#172121]">
            Tu diario empieza hoy
          </p>
          <p className="text-sm text-[#52605E] max-w-md mx-auto">
            Puedes escribir una entrada breve por tu cuenta o generar automáticamente el resumen de hoy con tus avances y conversaciones.
          </p>
          <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleOpenManualModal}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-white border border-[#E5EAE8] text-[#135D66] hover:border-[#135D66] cursor-pointer"
            >
              Escribir entrada manual
            </button>
            <button
              type="button"
              onClick={onRefreshTodayDiary}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-[#135D66] text-white hover:bg-[#0E4950] cursor-pointer"
            >
              Crear resumen de hoy
            </button>
          </div>
        </section>
      ) : sortedEntries.length === 0 ? (
        <section className="bg-white border border-[#E5EAE8] rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-medium text-[#172121]">
            No hay entradas con ese origen
          </p>
          <button
            type="button"
            onClick={() => setOriginFilter('todos')}
            className="text-xs font-medium text-[#135D66] hover:underline cursor-pointer"
          >
            Ver todas las entradas
          </button>
        </section>
      ) : (
        <div className="space-y-4">
          {sortedEntries.map((entry) => {
            const isEditing = editingId === entry.id;
            const resolvedOrigin: RecordOrigin =
              entry.origin ?? (entry.aiGenerated ? 'ia' : 'manual');
            const originBadge = ORIGIN_META[resolvedOrigin];

            return (
              <article
                key={entry.id}
                className="bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[#172121] text-base">
                        {entry.dateLabel}
                      </span>
                      <span className="text-[#CBD5D3]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[#768482] font-mono tabular-nums">
                        Actualizado {entry.updatedAt}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${originBadge.className}`}
                      >
                        {originBadge.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#52605E]">
                      {entry.moodLabel && (
                        <span className="px-2 py-0.5 rounded-md bg-[#F3F1F8] text-[#7D71A8] font-medium">
                          {entry.moodLabel}
                        </span>
                      )}
                      {entry.energyNote && (
                        <span className="font-mono text-[#135D66] tabular-nums">
                          {entry.energyNote}
                        </span>
                      )}
                      {entry.productivityNote && (
                        <>
                          <span className="text-[#CBD5D3]" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-[#5E8371] tabular-nums">
                            {entry.productivityNote}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {!isEditing && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditing(entry)}
                        aria-label="Editar entrada del diario"
                        className="p-2 rounded-lg text-[#768482] hover:text-[#135D66] hover:bg-[#F2F5F4] transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {confirmDeleteId === entry.id ? (
                        <div className="flex items-center gap-1 pl-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteEntry(entry.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#9F4A4A] text-white text-[11px] font-medium cursor-pointer"
                          >
                            Eliminar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-[11px] text-[#52605E] cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(entry.id)}
                          aria-label="Eliminar entrada del diario"
                          className="p-2 rounded-lg text-[#9AA7A5] hover:text-[#B4534B] hover:bg-[#FDF2F2] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {isEditing ? (
                  <div className="space-y-3 pt-1">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-[#4E5D5B]">
                        Resumen del día
                      </label>
                      <textarea
                        rows={3}
                        value={draftSummary}
                        onChange={(e) => setDraftSummary(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-[#4E5D5B]">
                        Nota personal (opcional)
                      </label>
                      <textarea
                        rows={2}
                        value={draftPersonalNote}
                        onChange={(e) => setDraftPersonalNote(e.target.value)}
                        placeholder="Agrega cualquier reflexión personal que quieras recordar..."
                        className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                      />
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 text-xs font-medium text-[#52605E] hover:text-[#172121] cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEditing(entry)}
                        className="px-4 py-1.5 rounded-xl text-xs font-medium bg-[#135D66] text-white hover:bg-[#0E4950] cursor-pointer"
                      >
                        Guardar
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="text-sm text-[#172121] leading-relaxed">
                      {entry.summary}
                    </p>

                    {entry.highlights.length > 0 && (
                      <div className="pt-3 border-t border-[#EFF2F1] space-y-1.5">
                        <p className="text-xs font-medium text-[#768482]">
                          Lo más relevante
                        </p>
                        <ul className="space-y-1 text-xs text-[#4E5D5B]">
                          {entry.highlights.map((item, idx) => (
                            <li key={idx} className="leading-relaxed">
                              • {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {entry.weakAreaNote && (
                      <p className="text-xs text-[#768482] pt-1">
                        {entry.weakAreaNote}
                      </p>
                    )}

                    {entry.personalNote && (
                      <div className="pt-3 border-t border-[#EFF2F1]">
                        <p className="text-xs font-medium text-[#768482] mb-1">
                          Nota personal
                        </p>
                        <p className="text-sm text-[#4E5D5B] italic leading-relaxed">
                          “{entry.personalNote}”
                        </p>
                      </div>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Modal: Manual diary entry */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nueva entrada en Mi diario"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleCreateManualEntry} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="diary-date" className="block text-xs font-medium text-[#4E5D5B]">
                Fecha
              </label>
              <input
                id="diary-date"
                type="date"
                required
                value={newDateKey}
                onChange={(e) => setNewDateKey(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="diary-mood" className="block text-xs font-medium text-[#4E5D5B]">
                Estado de ánimo
              </label>
              <select
                id="diary-mood"
                value={newMood}
                onChange={(e) => setNewMood(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
              >
                {MOOD_CHOICES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="diary-summary" className="block text-xs font-medium text-[#4E5D5B]">
              ¿Qué pasó o cómo sentiste tu día?
            </label>
            <textarea
              id="diary-summary"
              rows={3}
              required
              autoFocus
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="Escribe un resumen breve de tu día..."
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="diary-highlights" className="block text-xs font-medium text-[#4E5D5B]">
              Puntos relevantes (uno por línea, opcional)
            </label>
            <textarea
              id="diary-highlights"
              rows={2}
              value={newHighlightsText}
              onChange={(e) => setNewHighlightsText(e.target.value)}
              placeholder="Ej. Cerré pedidos de la semana&#10;Salí a caminar 30 minutos"
              className="w-full px-3.5 py-2 text-xs border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="diary-note" className="block text-xs font-medium text-[#4E5D5B]">
              Reflexión personal (opcional)
            </label>
            <textarea
              id="diary-note"
              rows={2}
              value={newPersonalNote}
              onChange={(e) => setNewPersonalNote(e.target.value)}
              placeholder="Algo que quieras recordar para después..."
              className="w-full px-3.5 py-2 text-xs border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-3.5 py-2 text-xs font-medium text-[#52605E] hover:text-[#172121] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#135D66] text-white rounded-xl hover:bg-[#0E4950] cursor-pointer"
            >
              Guardar entrada
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
