import React, { useState } from "react";
import { 
  Plus, 
  Trash2, 
  Edit2, 
  Search, 
  Info, 
  Sparkles, 
  BookOpen, 
  Check, 
  X,
  Volume2,
  RefreshCw
} from "lucide-react";

export interface DictionaryItem {
  id: string;
  originalWord: string;
  phoneticSub: string;
  description?: string;
}

interface DictionaryPanelProps {
  entries: DictionaryItem[];
  onAdd: (originalWord: string, phoneticSub: string, description: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onUpdate?: (id: string, phoneticSub: string, description: string) => Promise<void>;
  isLoggedIn: boolean;
  username?: string | null;
}

export default function DictionaryPanel({ 
  entries, 
  onAdd, 
  onDelete, 
  onUpdate,
  isLoggedIn,
  username
}: DictionaryPanelProps) {
  const [originalWord, setOriginalWord] = useState("");
  const [phoneticSub, setPhoneticSub] = useState("");
  const [description, setDescription] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Inline editing state matching "Action-Based" UI states
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPhonetic, setEditPhonetic] = useState("");
  const [editDesc, setEditDesc] = useState("");

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditorError(null);
    setSuccessMsg(null);

    if (!originalWord.trim() || !phoneticSub.trim()) {
      setEditorError("Please fill in both the original word and phonetic substitution.");
      return;
    }

    // Direct check for duplicate
    const isDuplicate = entries.some(
      (item) => item.originalWord.toLowerCase() === originalWord.trim().toLowerCase()
    );
    if (isDuplicate) {
      setEditorError(`"${originalWord.trim()}" is already in your phonetic dictionary list.`);
      return;
    }

    setIsSubmitting(true);
    try {
      await onAdd(originalWord.trim(), phoneticSub.trim(), description.trim());
      setOriginalWord("");
      setPhoneticSub("");
      setDescription("");
      setSuccessMsg("Phonetic override rule mapped successfully!");
      setTimeout(() => setSuccessMsg(null), 3500);
    } catch (err: any) {
      setEditorError(err.message || "Failed to save phonetic dictionary entry.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartEdit = (item: DictionaryItem) => {
    setEditingId(item.id);
    setEditPhonetic(item.phoneticSub);
    setEditDesc(item.description || "");
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditPhonetic("");
    setEditDesc("");
  };

  const handleSaveEdit = async (id: string) => {
    if (!editPhonetic.trim()) return;
    try {
      if (onUpdate) {
        await onUpdate(id, editPhonetic.trim(), editDesc.trim());
      }
      setEditingId(null);
      setSuccessMsg("Dictionary override updated.");
      setTimeout(() => setSuccessMsg(null), 2500);
    } catch (err: any) {
      setEditorError(err.message || "Failed to update dictionary entry.");
    }
  };

  // Seed standard phonetic templates to demo the dictionary functionality
  const handleSeedPresets = async () => {
    const presets = [
      { word: "bhaiya", sub: "bhye-ya", desc: "Forces standard Hindi 'bro' pronunciation instead of English 'buyer'" },
      { word: "dosto", sub: "dos-to", desc: "Corrects pronunciation for greeting 'friends'" },
      { word: "namaste", sub: "num-us-tay", desc: "Forces professional warm Indian greeting cadence" },
      { word: "Hinglish", sub: "hing-lish", desc: "Fluid English/Hindi cross blending articulation" },
      { word: "AI", sub: "ay-eye", desc: "Ensures clear spacing for letters A and I" }
    ];

    let seededCount = 0;
    for (const p of presets) {
      const exists = entries.some((e) => e.originalWord.toLowerCase() === p.word.toLowerCase());
      if (!exists) {
        try {
          await onAdd(p.word, p.sub, p.desc);
          seededCount++;
        } catch (e) {
          console.error("Seeding Preset fail:", e);
        }
      }
    }

    if (seededCount > 0) {
      setSuccessMsg(`Seeded ${seededCount} standard Hinglish phonetic pronunciation override templates!`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } else {
      setSuccessMsg("All standard templates are already in your list.");
      setTimeout(() => setSuccessMsg(null), 2500);
    }
  };

  const filteredEntries = entries.filter(
    (item) =>
      item.originalWord.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.phoneticSub.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div id="dictionary-management-panel" className="bg-slate-900/60 backdrop-blur-md rounded-2xl border border-white/10 p-5 sm:p-6 space-y-6">
      
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-4">
        <div>
          <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-indigo-400 shrink-0" />
            <span>Phonetic Pronunciation Dictionary</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Override native AI voiceover errors by mapping tricky words or brand names to phonetic spellings.
          </p>
        </div>
        
        {/* Sync sync state indicator */}
        <div className="flex items-center gap-2">
          {isLoggedIn ? (
            <span className="text-[10px] font-mono font-bold bg-indigo-500/10 text-indigo-300 px-2 py-1 rounded-full border border-indigo-500/20 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
              Synced with Cloud ({username || "Google User"})
            </span>
          ) : (
            <span className="text-[10px] font-mono bg-amber-500/10 text-amber-300 px-2 py-1 rounded-full border border-amber-500/20 flex items-center gap-1">
              Guest Mode (Saved in Browser)
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Form: Add Override Rules */}
        <div className="lg:col-span-5 space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-indigo-400" />
            Add Phonetic Override Mappings
          </h4>
          
          <form onSubmit={handleAddSubmit} className="space-y-4 bg-white/5 p-4 rounded-xl border border-white/5">
            {/* Original Word Input */}
            <div className="space-y-1.5">
              <label htmlFor="dict-orig" className="text-[10px] font-bold uppercase text-slate-400 font-mono tracking-wide block">
                Tricky Word / Brand Name:
              </label>
              <input
                id="dict-orig"
                type="text"
                placeholder="e.g. bhaiya, Swiggy, ChatGPT"
                value={originalWord}
                onChange={(e) => setOriginalWord(e.target.value)}
                className="w-full text-xs bg-slate-950 border border-white/10 rounded-lg p-2.5 text-slate-200 outline-none focus:border-indigo-500 transition-all font-sans"
              />
            </div>

            {/* Phonetic Substitution Input */}
            <div className="space-y-1.5">
              <label htmlFor="dict-sub" className="text-[10px] font-bold uppercase text-slate-400 font-mono tracking-wide block">
                How It Should Sound (Phonetic spelling):
              </label>
              <input
                id="dict-sub"
                type="text"
                placeholder="e.g. bhye-ya, swig-gee, chat جي پي ٽي"
                value={phoneticSub}
                onChange={(e) => setPhoneticSub(e.target.value)}
                className="w-full text-xs bg-slate-950 border border-white/10 rounded-lg p-2.5 text-slate-200 outline-none focus:border-indigo-500 transition-all font-sans"
              />
              <span className="text-[9px] text-slate-500 block font-mono">
                Tip: Space out syllables with hyphens (e.g., "ko-ka ko-lah").
              </span>
            </div>

            {/* Optional Description Input */}
            <div className="space-y-1.5">
              <label htmlFor="dict-desc" className="text-[10px] font-bold uppercase text-slate-400 font-mono tracking-wide block">
                Label / Purpose (Optional):
              </label>
              <input
                id="dict-desc"
                type="text"
                placeholder="e.g. Correct native voice slider, Swiggy brand tone"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full text-xs bg-slate-950 border border-white/10 rounded-lg p-2.5 text-slate-200 outline-none focus:border-indigo-500 transition-all font-sans"
              />
            </div>

            {editorError && (
              <p className="text-xs text-rose-400 flex items-center gap-1 font-mono">
                <Info className="w-3.5 h-3.5 shrink-0" />
                <span>{editorError}</span>
              </p>
            )}

            {successMsg && (
              <p className="text-xs text-emerald-400 flex items-center gap-1 font-mono">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{successMsg}</span>
              </p>
            )}

            <div className="flex items-center gap-2 pt-1.5">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-bold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md shadow-indigo-500/10"
              >
                {isSubmitting ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>Register Mapping</span>
              </button>

              <button
                type="button"
                onClick={handleSeedPresets}
                className="bg-white/5 hover:bg-white/10 hover:text-indigo-300 text-slate-300 border border-white/10 text-xs font-semibold py-2 px-3 rounded-lg flex items-center justify-center gap-1 transition-all cursor-pointer"
                title="Load generic Hinglish pronunciations helper templates"
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                <span>Presets</span>
              </button>
            </div>
          </form>
        </div>

        {/* List: Current Rules table list */}
        <div className="lg:col-span-7 flex flex-col space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5 font-mono">
              <BookOpen className="w-4 h-4 text-emerald-400" />
              Overridden Vocabulary ({entries.length})
            </h4>
            
            {/* Search filter input */}
            <div className="relative max-w-xs flex-1">
              <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-500" />
              <input
                type="text"
                placeholder="Search definitions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs bg-slate-950 border border-white/10 rounded-lg pl-8 pr-2.5 py-1.8 text-slate-300 outline-none focus:border-indigo-500/40 transition-all font-sans"
              />
            </div>
          </div>

          <div className="flex-1 overflow-hidden rounded-xl border border-white/5 bg-slate-950/40 flex flex-col min-h-[300px]">
            {entries.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-slate-500 space-y-3">
                <div className="w-10 h-10 rounded-full bg-slate-900 flex items-center justify-center border border-white/5 border-dashed">
                  <BookOpen className="w-5 h-5 text-slate-600" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-400">Dictionary is Empty</p>
                  <p className="text-[11px] text-slate-500 mt-1 max-w-xs leading-relaxed">
                    Tricky brand accents or unique names might sound weird. Register your first phonetic mapping or tap "Presets" to load default examples.
                  </p>
                </div>
              </div>
            ) : filteredEntries.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-slate-500">
                <p className="text-xs font-bold">No matching override rules found</p>
                <p className="text-[10px] text-slate-600 mt-1">Try resetting your filter string.</p>
              </div>
            ) : (
              <div className="overflow-y-auto max-h-[380px] divide-y divide-white/5">
                {filteredEntries.map((item) => {
                  const isEditing = editingId === item.id;
                  return (
                    <div 
                      key={item.id} 
                      className={`p-3.5 transition-colors duration-150 flex items-start gap-3 justify-between ${
                        isEditing ? "bg-indigo-500/5" : "hover:bg-white/5"
                      }`}
                    >
                      <div className="space-y-1 flex-1 min-w-0 pr-2">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          {/* Original tricky word */}
                          <span className="text-xs font-extrabold text-slate-200 bg-white/5 p-0.5 px-1.5 rounded border border-white/5 font-mono">
                            {item.originalWord}
                          </span>
                          <span className="text-slate-500 text-[10px] font-mono">➔</span>
                          
                          {/* Replacement phonetic sub */}
                          {isEditing ? (
                            <input
                              type="text"
                              value={editPhonetic}
                              onChange={(e) => setEditPhonetic(e.target.value)}
                              className="text-xs bg-slate-950 border border-indigo-500/60 rounded px-2 py-0.5 text-slate-200 outline-none focus:border-indigo-400"
                            />
                          ) : (
                            <span className="text-xs font-bold text-indigo-400 font-sans flex items-center gap-1">
                              "{item.phoneticSub}"
                            </span>
                          )}
                        </div>

                        {/* Description label mapping */}
                        {isEditing ? (
                          <input
                            type="text"
                            value={editDesc}
                            onChange={(e) => setEditDesc(e.target.value)}
                            className="w-full text-[11px] bg-slate-950 border border-white/10 rounded px-2 py-1 text-slate-400 mt-1"
                            placeholder="Optional label notes"
                          />
                        ) : (
                          item.description && (
                            <p className="text-[11px] text-slate-400 font-sans italic line-clamp-1">
                              {item.description}
                            </p>
                          )
                        )}
                      </div>

                      {/* Edit control actions block */}
                      <div className="flex items-center gap-1 shrink-0">
                        {isEditing ? (
                          <>
                            <button
                              onClick={() => handleSaveEdit(item.id)}
                              className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 hover:text-emerald-300 transition-all cursor-pointer"
                              title="Commit change"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={handleCancelEdit}
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-slate-300 transition-all cursor-pointer"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            {onUpdate && (
                              <button
                                onClick={() => handleStartEdit(item)}
                                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-slate-200 transition-all cursor-pointer"
                                title="Edit mapping rule"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => onDelete(item.id)}
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/10 text-slate-400 hover:text-rose-400 transition-all cursor-pointer"
                              title="Delete mapping rule"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
