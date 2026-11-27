import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Brain,
  Edit3,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  AiMemoryRecord,
  LibraryCategory,
  LibraryEntry,
  LifeSpace,
  RecordOrigin,
} from '../../types/balance';
import { formatCurrentDateMeta } from '../../utils/moodAnalytics';
import { Modal } from '../ui/Modal';

interface LibraryViewProps {
  entries: LibraryEntry[];
  aiMemories: AiMemoryRecord[];
  spaces: LifeSpace[];
  onAddEntry: (entry: LibraryEntry) => void;
  onUpdateEntry: (entry: LibraryEntry) => void;
  onDeleteEntry: (id: string) => void;
  onAddMemory: (memory: AiMemoryRecord) => void;
  onUpdateMemory: (memory: AiMemoryRecord) => void;
  onDeleteMemory: (id: string) => void;
}

const CATEGORIES: Array<'Todas' | LibraryCategory> = [
  'Todas',
  'Idea',
  'Nota',
  'Reflexión',
  'Recurso',
];

const MEMORY_CATEGORY_LABELS: Record<AiMemoryRecord['category'], string> = {
  patron: 'Patrón',
  preferencia: 'Preferencia',
  insight: 'Insight',
  hecho: 'Hecho clave',
  estrategia: 'Estrategia',
};

const ORIGIN_META: Record<RecordOrigin, { label: string; className: string }> = {
  manual: { label: 'Manual', className: 'bg-[#F2F5F4] text-[#4E5D5B]' },
  conversacional: { label: 'Conversacional', className: 'bg-[#ECF4F5] text-[#135D66]' },
  ia: { label: 'Generado por IA', className: 'bg-[#F3F1F8] text-[#7D71A8]' },
  importado: { label: 'Importado', className: 'bg-[#FBF6EC] text-[#9A743B]' },
};

export function LibraryView({
  entries,
  aiMemories,
  spaces,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
}: LibraryViewProps) {
  const [activeTab, setActiveTab] = useState<'notas' | 'memorias'>('notas');

  // Notes state
  const [activeCategory, setActiveCategory] = useState<'Todas' | LibraryCategory>('Todas');
  const [originFilter, setOriginFilter] = useState<'todos' | RecordOrigin>('todos');
  const [search, setSearch] = useState('');
  const [selectedEntry, setSelectedEntry] = useState<LibraryEntry | null>(null);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<LibraryCategory>('Idea');
  const [spaceName, setSpaceName] = useState(spaces[0]?.name ?? 'Desarrollo personal');
  const [content, setContent] = useState('');
  const [showSpacePicker, setShowSpacePicker] = useState(false);

  // Memories state
  const [memoryModalOpen, setMemoryModalOpen] = useState(false);
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [memTitle, setMemTitle] = useState('');
  const [memContent, setMemContent] = useState('');
  const [memCategory, setMemCategory] = useState<AiMemoryRecord['category']>('insight');
  const [memSpaceName, setMemSpaceName] = useState(spaces[0]?.name ?? 'Bienestar');
  const [memOrigin, setMemOrigin] = useState<RecordOrigin>('manual');
  const [confirmDeleteMemoryId, setConfirmDeleteMemoryId] = useState<string | null>(null);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((item) => {
      const matchesCat = activeCategory === 'Todas' || item.category === activeCategory;
      const itemOrigin: RecordOrigin = item.origin ?? 'manual';
      const matchesOrigin = originFilter === 'todos' || itemOrigin === originFilter;
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.spaceName.toLowerCase().includes(q);
      return matchesCat && matchesOrigin && matchesSearch;
    });
  }, [entries, activeCategory, originFilter, search]);

  const filteredMemories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return aiMemories.filter((mem) => {
      const matchesOrigin = originFilter === 'todos' || mem.origin === originFilter;
      const matchesSearch =
        !q ||
        mem.title.toLowerCase().includes(q) ||
        mem.content.toLowerCase().includes(q) ||
        mem.spaceName.toLowerCase().includes(q);
      return matchesOrigin && matchesSearch;
    });
  }, [aiMemories, originFilter, search]);

  const openCreateNote = () => {
    setEditingNoteId(null);
    setTitle('');
    setCategory('Idea');
    setSpaceName(spaces[0]?.name ?? 'Desarrollo personal');
    setContent('');
    setShowSpacePicker(false);
    setNoteModalOpen(true);
  };

  const openEditNote = (entry: LibraryEntry) => {
    setSelectedEntry(null);
    setEditingNoteId(entry.id);
    setTitle(entry.title);
    setCategory(entry.category);
    setSpaceName(entry.spaceName);
    setContent(entry.content);
    setShowSpacePicker(true);
    setNoteModalOpen(true);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const todayLabel = formatCurrentDateMeta().dateLabel;

    if (editingNoteId) {
      const existing = entries.find((item) => item.id === editingNoteId);
      if (!existing) return;
      onUpdateEntry({
        ...existing,
        title: title.trim(),
        category,
        spaceName,
        content: content.trim(),
        updatedAt: todayLabel,
      });
    } else {
      onAddEntry({
        id: `lib-${Date.now()}`,
        title: title.trim(),
        category,
        spaceName,
        updatedAt: todayLabel,
        content: content.trim(),
        origin: 'manual',
      });
    }

    setNoteModalOpen(false);
    setEditingNoteId(null);
  };

  const openCreateMemory = () => {
    setEditingMemoryId(null);
    setMemTitle('');
    setMemContent('');
    setMemCategory('insight');
    setMemSpaceName(spaces[0]?.name ?? 'Bienestar');
    setMemOrigin('manual');
    setMemoryModalOpen(true);
  };

  const openEditMemory = (mem: AiMemoryRecord) => {
    setEditingMemoryId(mem.id);
    setMemTitle(mem.title);
    setMemContent(mem.content);
    setMemCategory(mem.category);
    setMemSpaceName(mem.spaceName);
    setMemOrigin(mem.origin);
    setMemoryModalOpen(true);
  };

  const handleSaveMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memTitle.trim() || !memContent.trim()) return;
    const todayLabel = formatCurrentDateMeta().dateLabel;

    if (editingMemoryId) {
      const existing = aiMemories.find((m) => m.id === editingMemoryId);
      if (!existing) return;
      onUpdateMemory({
        ...existing,
        title: memTitle.trim(),
        content: memContent.trim(),
        category: memCategory,
        spaceName: memSpaceName,
        origin: memOrigin,
        updatedAt: todayLabel,
      });
    } else {
      onAddMemory({
        id: `mem-${Date.now()}`,
        title: memTitle.trim(),
        content: memContent.trim(),
        category: memCategory,
        spaceName: memSpaceName,
        origin: memOrigin,
        createdAt: todayLabel,
        updatedAt: todayLabel,
      });
    }

    setMemoryModalOpen(false);
    setEditingMemoryId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E5EAE8]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172121]">
            Mi biblioteca
          </h1>
          <p className="text-sm text-[#52605E] mt-1">
            {activeTab === 'notas'
              ? 'Ideas, notas, reflexiones y recursos personales'
              : 'Memorias, patrones e insights guardados con trazabilidad de origen'}
          </p>
        </div>

        <button
          type="button"
          onClick={activeTab === 'notas' ? openCreateNote : openCreateMemory}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{activeTab === 'notas' ? 'Nueva nota' : 'Nuevo registro de memoria'}</span>
        </button>
      </div>

      {/* Top mode switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 bg-white border border-[#E5EAE8] rounded-xl w-fit"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'notas'}
            onClick={() => setActiveTab('notas')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'notas'
                ? 'bg-[#ECF4F5] text-[#135D66]'
                : 'text-[#52605E] hover:text-[#172121]'
            }`}
          >
            Notas y recursos ({entries.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'memorias'}
            onClick={() => setActiveTab('memorias')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'memorias'
                ? 'bg-[#ECF4F5] text-[#135D66]'
                : 'text-[#52605E] hover:text-[#172121]'
            }`}
          >
            <Brain className="w-3.5 h-3.5" />
            <span>Memoria e insights ({aiMemories.length})</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <select
            aria-label="Filtrar por origen"
            value={originFilter}
            onChange={(e) => setOriginFilter(e.target.value as 'todos' | RecordOrigin)}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
          >
            <option value="todos">Todos los orígenes</option>
            <option value="manual">Manual</option>
            <option value="conversacional">Conversacional</option>
            <option value="ia">Generado por IA</option>
            <option value="importado">Importado</option>
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#768482] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === 'notas' ? 'Buscar en tu biblioteca...' : 'Buscar en memorias...'
              }
              className="w-full pl-10 pr-3.5 py-2 text-sm bg-white border border-[#E5EAE8] rounded-xl text-[#172121] placeholder:text-[#768482] focus:outline-none focus:border-[#135D66]"
            />
          </div>
        </div>
      </div>

      {/* TAB 1: Notas y recursos */}
      {activeTab === 'notas' && (
        <>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E5EAE8] rounded-xl w-fit">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeCategory === cat
                    ? 'bg-[#ECF4F5] text-[#135D66]'
                    : 'text-[#52605E] hover:text-[#172121]'
                }`}
              >
                {cat === 'Todas' ? 'Todas' : `${cat}s`.replace('Reflexións', 'Reflexiones')}
              </button>
            ))}
          </div>

          {filteredNotes.length === 0 ? (
            <div className="bg-white border border-[#E5EAE8] rounded-2xl p-12 text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-[#F3F1F8] text-[#7D71A8] flex items-center justify-center mx-auto">
                <BookOpen className="w-5 h-5" />
              </div>
              <p className="text-base font-medium text-[#172121]">
                No encontramos registros con ese filtro
              </p>
              <p className="text-sm text-[#52605E] max-w-md mx-auto">
                Prueba limpiando la búsqueda o guarda una nueva idea, nota o reflexión personal.
              </p>
              <div className="pt-2 flex items-center justify-center gap-3">
                {(search || activeCategory !== 'Todas' || originFilter !== 'todos') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setActiveCategory('Todas');
                      setOriginFilter('todos');
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-medium bg-[#F2F5F4] text-[#4E5D5B] hover:text-[#172121] cursor-pointer"
                  >
                    Limpiar filtros
                  </button>
                )}
                <button
                  type="button"
                  onClick={openCreateNote}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-[#135D66] text-white hover:bg-[#0E4950] cursor-pointer"
                >
                  Crear nota
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredNotes.map((entry) => {
                const badge = ORIGIN_META[entry.origin ?? 'manual'];
                return (
                  <article
                    key={entry.id}
                    onClick={() => setSelectedEntry(entry)}
                    className="bg-white border border-[#E5EAE8] hover:border-[#C9D5D2] rounded-2xl p-6 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs text-[#768482] truncate">
                          {entry.category} · {entry.spaceName}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-medium shrink-0 ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <h2 className="text-base font-semibold text-[#172121] leading-snug">
                        {entry.title}
                      </h2>
                      <p className="text-sm text-[#4E5D5B] leading-relaxed line-clamp-3">
                        {entry.content}
                      </p>
                    </div>

                    <p className="text-xs text-[#768482] pt-3 border-t border-[#EFF2F1]">
                      Actualizado el {entry.updatedAt}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 2: Memoria e insights IA */}
      {activeTab === 'memorias' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E5EAE8] rounded-2xl p-4 text-xs text-[#52605E] leading-relaxed">
            Aquí puedes consultar, editar o eliminar lo que Balance OS recuerda sobre tus hábitos, preferencias, patrones o decisiones. Cada registro identifica su origen para mantener control total cuando se integre la IA en backend.
          </div>

          {filteredMemories.length === 0 ? (
            <div className="bg-white border border-[#E5EAE8] rounded-2xl p-12 text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-[#ECF4F5] text-[#135D66] flex items-center justify-center mx-auto">
                <Brain className="w-5 h-5" />
              </div>
              <p className="text-base font-medium text-[#172121]">
                {aiMemories.length === 0
                  ? 'Aún no hay memorias o insights guardados'
                  : 'No hay memorias que coincidan con ese filtro'}
              </p>
              <p className="text-sm text-[#52605E] max-w-md mx-auto">
                Registra aprendizajes clave, preferencias personales o patrones que quieras conservar con su origen claramente etiquetado.
              </p>
              <button
                type="button"
                onClick={openCreateMemory}
                className="px-4 py-2 rounded-xl text-xs font-medium bg-[#135D66] text-white hover:bg-[#0E4950] cursor-pointer"
              >
                Añadir registro de memoria
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredMemories.map((mem) => {
                const badge = ORIGIN_META[mem.origin];
                return (
                  <article
                    key={mem.id}
                    className="bg-white border border-[#E5EAE8] rounded-2xl p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded-md bg-[#F7F8F7] text-[#4E5D5B] font-medium">
                            {MEMORY_CATEGORY_LABELS[mem.category]}
                          </span>
                          <span className="text-[#768482]">{mem.spaceName}</span>
                          <span
                            className={`px-2 py-0.5 rounded-md font-medium ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditMemory(mem)}
                            aria-label="Editar memoria"
                            className="p-1.5 rounded-lg text-[#768482] hover:text-[#135D66] hover:bg-[#F2F5F4] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteMemoryId === mem.id ? (
                            <div className="flex items-center gap-1 pl-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteMemory(mem.id);
                                  setConfirmDeleteMemoryId(null);
                                }}
                                className="px-2 py-1 rounded-md bg-[#9F4A4A] text-white text-[10px] font-medium cursor-pointer"
                              >
                                Borrar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMemoryId(null)}
                                className="px-1.5 py-1 text-[10px] text-[#52605E] cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMemoryId(mem.id)}
                              aria-label="Eliminar memoria"
                              className="p-1.5 rounded-lg text-[#9AA7A5] hover:text-[#9F4A4A] hover:bg-[#FDF2F2] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <h3 className="text-sm font-semibold text-[#172121] leading-snug">
                        {mem.title}
                      </h3>
                      <p className="text-xs text-[#4E5D5B] leading-relaxed whitespace-pre-line">
                        {mem.content}
                      </p>
                    </div>

                    <p className="text-[11px] text-[#768482] pt-2.5 border-t border-[#EFF2F1]">
                      Actualizado {mem.updatedAt}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal: Leer / Editar / Eliminar nota */}
      <Modal
        open={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
        title={selectedEntry?.title ?? ''}
        subtitle={
          selectedEntry
            ? `${selectedEntry.category} · ${selectedEntry.spaceName} · ${selectedEntry.updatedAt} · ${ORIGIN_META[selectedEntry.origin ?? 'manual'].label}`
            : ''
        }
      >
        {selectedEntry && (
          <div className="space-y-6">
            <p className="text-[15px] leading-relaxed text-[#172121] whitespace-pre-line">
              {selectedEntry.content}
            </p>
            <div className="flex items-center justify-between pt-4 border-t border-[#EFF2F1]">
              <button
                type="button"
                onClick={() => {
                  onDeleteEntry(selectedEntry.id);
                  setSelectedEntry(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-[#8C4A4A] hover:bg-[#FAF1F1] transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Eliminar nota</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditNote(selectedEntry)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white border border-[#E5EAE8] text-[#135D66] hover:border-[#135D66] cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedEntry(null)}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-[#ECF4F5] text-[#135D66] hover:bg-[#DFEEF0] cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal: Crear / Editar nota */}
      <Modal
        open={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        title={editingNoteId ? 'Editar nota' : 'Nueva nota'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveNote} className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(['Idea', 'Nota', 'Reflexión', 'Recurso'] as LibraryCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  category === cat
                    ? 'bg-[#ECF4F5] text-[#135D66]'
                    : 'bg-[#F7F8F7] text-[#52605E] hover:text-[#172121]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <input
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título breve..."
            className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
          />

          <textarea
            rows={4}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Escribe aquí tu idea o nota..."
            className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
          />

          <button
            type="button"
            onClick={() => setShowSpacePicker((v) => !v)}
            className="text-xs text-[#135D66] hover:underline cursor-pointer"
          >
            {showSpacePicker ? 'Ocultar espacio' : `+ Asociar a espacio (${spaceName})`}
          </button>

          {showSpacePicker && (
            <select
              value={spaceName}
              onChange={(e) => setSpaceName(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
            >
              {spaces.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => setNoteModalOpen(false)}
              className="px-3.5 py-2 text-xs font-medium text-[#52605E] hover:text-[#172121] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#135D66] text-white rounded-xl hover:bg-[#0E4950] transition-colors cursor-pointer"
            >
              {editingNoteId ? 'Guardar cambios' : 'Guardar'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Crear / Editar memoria o insight */}
      <Modal
        open={memoryModalOpen}
        onClose={() => setMemoryModalOpen(false)}
        title={editingMemoryId ? 'Editar registro de memoria' : 'Nuevo registro de memoria'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveMemory} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="mem-title" className="block text-xs font-medium text-[#4E5D5B]">
              Título
            </label>
            <input
              id="mem-title"
              type="text"
              required
              autoFocus
              value={memTitle}
              onChange={(e) => setMemTitle(e.target.value)}
              placeholder="Ej. Horario donde más rindo creativamente"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="mem-content" className="block text-xs font-medium text-[#4E5D5B]">
              Detalle o aprendizaje
            </label>
            <textarea
              id="mem-content"
              rows={3}
              required
              value={memContent}
              onChange={(e) => setMemContent(e.target.value)}
              placeholder="Qué debe recordar Balance OS para acompañarte mejor..."
              className="w-full px-3.5 py-2 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              aria-label="Tipo de memoria"
              value={memCategory}
              onChange={(e) =>
                setMemCategory(e.target.value as AiMemoryRecord['category'])
              }
              className="px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121]"
            >
              <option value="insight">Insight</option>
              <option value="patron">Patrón</option>
              <option value="preferencia">Preferencia</option>
              <option value="hecho">Hecho clave</option>
              <option value="estrategia">Estrategia</option>
            </select>

            <select
              aria-label="Origen del registro"
              value={memOrigin}
              onChange={(e) => setMemOrigin(e.target.value as RecordOrigin)}
              className="px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121]"
            >
              <option value="manual">Manual</option>
              <option value="conversacional">Conversacional</option>
              <option value="ia">Generado por IA</option>
              <option value="importado">Importado</option>
            </select>

            <select
              aria-label="Espacio asociado"
              value={memSpaceName}
              onChange={(e) => setMemSpaceName(e.target.value)}
              className="px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121]"
            >
              {spaces.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setMemoryModalOpen(false)}
              className="px-3.5 py-2 text-xs font-medium text-[#52605E] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#135D66] text-white rounded-xl hover:bg-[#0E4950] cursor-pointer"
            >
              {editingMemoryId ? 'Guardar cambios' : 'Guardar'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
