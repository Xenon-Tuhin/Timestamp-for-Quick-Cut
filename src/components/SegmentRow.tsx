import React, { useState } from "react";
import { Segment } from "../types";
import { Play, Trash2, Split, Clock, RefreshCw } from "lucide-react";
import { formatMsToTimestamp } from "../utils/exportUtils";

interface SegmentRowProps {
  segment: Segment;
  isActive: boolean;
  onUpdate: (updated: Segment) => void;
  onDelete: (id: string) => void;
  onSplit: (id: string, splitPointMs: number) => void;
  onPlayAtTime: (ms: number) => void;
}

export const SegmentRow: React.FC<SegmentRowProps> = ({
  segment,
  isActive,
  onUpdate,
  onDelete,
  onSplit,
  onPlayAtTime,
}) => {
  const [isEditingTime, setIsEditingTime] = useState(false);
  const [tempStart, setTempStart] = useState(segment.start_ms.toString());
  const [tempEnd, setTempEnd] = useState(segment.end_ms.toString());

  const handleSpeakerToggle = () => {
    const nextSpeaker = segment.speaker === "Xenon" ? "Silica" : "Xenon";
    onUpdate({ ...segment, speaker: nextSpeaker });
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onUpdate({ ...segment, text: e.target.value });
  };

  const handleTimeSave = () => {
    const startNum = parseInt(tempStart) || 0;
    const endNum = parseInt(tempEnd) || 0;
    
    if (endNum < startNum) {
      alert("Error: End time cannot be less than start time.");
      return;
    }
    
    onUpdate({
      ...segment,
      start_ms: startNum,
      end_ms: endNum,
    });
    setIsEditingTime(false);
  };

  const handleCancelTimeEdit = () => {
    setTempStart(segment.start_ms.toString());
    setTempEnd(segment.end_ms.toString());
    setIsEditingTime(false);
  };

  const isXenon = segment.speaker === "Xenon";

  return (
    <div
      className={`relative w-full rounded-2xl border transition-all duration-300 p-5 ${
        isActive
          ? isXenon
            ? "border-cyan-500 bg-cyan-950/15 shadow-[0_0_10px_rgba(6,182,212,0.1)] scale-[1.01]"
            : "border-purple-500 bg-purple-950/15 shadow-[0_0_10px_rgba(168,85,247,0.1)] scale-[1.01]"
          : "border-[#1E2028] bg-[#161B22]/40 hover:border-[#2D333B]"
      }`}
    >
      <div className="flex flex-col md:flex-row md:items-start gap-4">
        {/* Play & Speaker controls left rail */}
        <div className="flex items-center md:flex-col gap-2 shrink-0 md:w-32">
          {/* Play Segment Trigger */}
          <button
            onClick={() => onPlayAtTime(segment.start_ms)}
            className="w-10 h-10 rounded-xl bg-[#0A0B10] border border-[#1E2028] hover:border-[#2D333B] text-slate-300 hover:text-white transition-all flex items-center justify-center shrink-0"
            title="Listen to this segment"
          >
            <Play className={`w-4 h-4 text-emerald-400 fill-emerald-400/20`} />
          </button>

          {/* Speaker label picker toggle */}
          <button
            onClick={handleSpeakerToggle}
            className={`w-full py-1.5 px-3 rounded-xl text-xs font-semibold select-none flex items-center justify-center gap-1.5 border transition-all ${
              isXenon
                ? "bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border-cyan-500/35 hover:border-cyan-500/50"
                : "bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 border-purple-500/35 hover:border-purple-500/50"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${isXenon ? "bg-cyan-400" : "bg-purple-400 animate-pulse"}`} />
            <span>{segment.speaker}</span>
          </button>
        </div>

        {/* Content dialogue body */}
        <div className="grow space-y-3">
          {/* Header metadata row */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            {/* Timestamp block */}
            {isEditingTime ? (
              <div className="flex items-center gap-2 bg-[#0A0B10] p-1.5 rounded-lg border border-[#1E2028]">
                <div className="flex items-center gap-1">
                  <span className="text-[9px] text-[#8B949E] uppercase font-sans">Start (ms)</span>
                  <input
                    type="number"
                    value={tempStart}
                    onChange={(e) => setTempStart(e.target.value)}
                    className="w-16 bg-[#161B22] border border-[#2D333B] text-white text-xs px-1 py-0.5 rounded focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-[9px] text-[#8B949E] uppercase font-sans">End (ms)</span>
                  <input
                    type="number"
                    value={tempEnd}
                    onChange={(e) => setTempEnd(e.target.value)}
                    className="w-16 bg-[#161B22] border border-[#2D333B] text-white text-xs px-1 py-0.5 rounded focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleTimeSave}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] uppercase font-bold px-1.5 py-0.5 rounded"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={handleCancelTimeEdit}
                  className="text-slate-400 hover:text-white text-[10px] px-1 py-0.5"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div
                onClick={() => setIsEditingTime(true)}
                className="flex items-center gap-1.5 text-[#8B949E] hover:text-white cursor-pointer select-none font-mono bg-[#0A0B10] px-2.5 py-1 rounded-xl border border-[#1E2028] hover:border-[#2D333B] transition-colors"
                title="Click to edit raw timestamps"
              >
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span>
                  {formatMsToTimestamp(segment.start_ms)} – {formatMsToTimestamp(segment.end_ms)}
                </span>
                <span className="text-[9px] text-slate-600 px-1 font-sans">({segment.end_ms - segment.start_ms}ms)</span>
              </div>
            )}

            {/* Split / Delete Operations */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  const mid = Math.floor((segment.start_ms + segment.end_ms) / 2);
                  const splitPrompt = prompt(
                    `Split point in milliseconds (between ${segment.start_ms} and ${segment.end_ms}):`,
                    mid.toString()
                  );
                  if (splitPrompt) {
                    const splitVal = parseInt(splitPrompt);
                    if (splitVal > segment.start_ms && splitVal < segment.end_ms) {
                      onSplit(segment.id, splitVal);
                    } else {
                      alert("Invalid split point. Must be strictly between start and end milliseconds.");
                    }
                  }
                }}
                className="p-2 text-slate-500 hover:text-indigo-400 hover:bg-[#161B22]/60 rounded-xl transition-all flex items-center justify-center"
                title="Split this segment dialogue"
              >
                <Split className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => onDelete(segment.id)}
                className="p-2 text-slate-500 hover:text-rose-400 hover:bg-[#161B22]/60 rounded-xl transition-all flex items-center justify-center"
                title="Delete this segment"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Dialogue transcript textarea edit field */}
          <textarea
            value={segment.text}
            onChange={handleTextChange}
            className="w-full bg-[#0A0B10]/40 border border-[#1E2028] hover:border-[#2D333B] focus:border-indigo-500 text-sm text-[#E4E6EB] p-3.5 rounded-xl focus:outline-none resize-y min-h-[60px] leading-relaxed transition-all"
            placeholder="Type transcript content..."
          />
        </div>
      </div>
    </div>
  );
};
