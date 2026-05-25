import React, { useRef, useState } from "react";
import { VoiceoverItem } from "../types";
import { Play, Pause, Trash2, Download, Copy, RefreshCw, Calendar, RefreshCw as RewindIcon, Volume2 } from "lucide-react";

interface VoiceoverHistoryProps {
  items: VoiceoverItem[];
  onDelete: (id: string) => void;
  onLoadText: (
    text: string, 
    voice: string, 
    tone: string, 
    mode: any,
    speedValue?: number,
    pitchValue?: string
  ) => void;
  activePlayingId: string | null;
  onPlayToggle: (id: string, audioUrl: string) => void;
}

export default function VoiceoverHistory({
  items,
  onDelete,
  onLoadText,
  activePlayingId,
  onPlayToggle,
}: VoiceoverHistoryProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const getModeLabel = (mode: string) => {
    switch (mode) {
      case "direct":
        return "Direct";
      case "perfect-hinglish":
        return "Optimized Hinglish";
      case "translation-hindi":
        return "Hindi";
      case "translation-english":
        return "English";
      default:
        return mode;
    }
  };

  const formatDate = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' - ' + d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    } catch {
      return "Recently";
    }
  };

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 border border-dashed border-white/10 rounded-2xl bg-white/5 text-center backdrop-blur-md">
        <Volume2 className="w-8 h-8 text-slate-500 mb-2.5 animate-pulse" />
        <p className="text-slate-300 text-sm font-medium">No Voiceovers Saved Yet</p>
        <p className="text-slate-400 text-xs mt-1 max-w-xs">Write some Hindi or English text above and click Generate to see your audio history here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center px-1">
        <h3 className="text-sm font-semibold text-slate-300 tracking-wider uppercase font-mono">History & Recordings</h3>
        <span className="text-xs text-slate-400 font-mono italic">{items.length} file{items.length === 1 ? '' : 's'} stored locally</span>
      </div>

      <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
        {items.map((item) => (
          <div
            key={item.id}
            id={`history-item-${item.id}`}
            className={`p-4 rounded-xl border transition-all duration-200 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between backdrop-blur-md ${
              activePlayingId === item.id
                ? "bg-indigo-500/10 border-indigo-500/50 shadow-[0_0_12px_rgba(99,102,241,0.2)]"
                : "bg-white/5 border-white/10 hover:border-white/25 hover:bg-white/10"
            }`}
          >
            <div className="flex-1 space-y-2 min-w-0">
              {/* Header badges and timestamp */}
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                <span className="bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded border border-indigo-500/30">
                  Voice: {item.voice}
                </span>
                <span className="bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded border border-rose-500/30">
                  Tone: {item.tone}
                </span>
                <span className="bg-white/10 text-slate-200 px-2 py-0.5 rounded border border-white/10">
                  Mode: {getModeLabel(item.mode)}
                </span>
                {item.speed && (
                  <span className="bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/30">
                    Speed: {item.speed}x
                  </span>
                )}
                {item.pitch && item.pitch !== "normal" && (
                  <span className="bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded border border-amber-500/30 uppercase">
                    Pitch: {item.pitch}
                  </span>
                )}
                <span className="text-slate-400 flex items-center gap-1 ml-auto">
                  <Calendar className="w-3 h-3" />
                  {formatDate(item.timestamp)}
                </span>
              </div>

              {/* Text content previews */}
              <div className="space-y-1">
                <div className="text-xs text-slate-300 font-medium line-clamp-2">
                  {item.originalText}
                </div>
                {item.processedText !== item.originalText && (
                  <div className="text-[11px] text-teal-300 italic font-medium line-clamp-2 pl-2 border-l border-teal-500/40">
                    AI Prepared: {item.processedText}
                  </div>
                )}
              </div>
            </div>

            {/* Quick Action Controls */}
            <div className="flex items-center gap-2 self-end md:self-center">
              {/* Play/Pause Button */}
              <button
                id={`btn-play-history-${item.id}`}
                onClick={() => onPlayToggle(item.id, item.audioUrl)}
                className={`p-2.5 rounded-lg border transition-all duration-200 cursor-pointer ${
                  activePlayingId === item.id
                    ? "bg-gradient-to-r from-indigo-600 to-rose-600 text-white border-white/20 shadow-md"
                    : "bg-white/5 text-slate-300 border-white/10 hover:border-white/20 hover:text-white"
                }`}
                title={activePlayingId === item.id ? "Pause Voiceover" : "Listen Voiceover"}
              >
                {activePlayingId === item.id ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
              </button>

              {/* Load back to editor */}
              <button
                id={`btn-load-history-${item.id}`}
                onClick={() => onLoadText(item.originalText, item.voice, item.tone, item.mode, item.speed, item.pitch)}
                className="p-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-slate-300 hover:text-white transition-all duration-200 cursor-pointer"
                title="Send text to Editor"
              >
                <Copy className="w-4 h-4" />
              </button>

              {/* Download Audio */}
              <a
                id={`btn-download-history-${item.id}`}
                href={item.audioUrl}
                download={`voiceover-${item.voice}-${item.tone}-${Date.now()}.wav`}
                className="p-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-slate-300 hover:text-white transition-all duration-200 cursor-pointer flex items-center justify-center"
                title="Download WAV Audio"
              >
                <Download className="w-4 h-4" />
              </a>

              {/* Trash */}
              <button
                id={`btn-delete-history-${item.id}`}
                onClick={() => onDelete(item.id)}
                className="p-2.5 rounded-lg bg-white/5 hover:bg-rose-950/30 border border-white/10 hover:border-rose-900/40 text-slate-400 hover:text-rose-400 transition-all duration-200 cursor-pointer"
                title="Delete Recording"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
