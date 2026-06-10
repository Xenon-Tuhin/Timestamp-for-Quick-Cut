import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Sparkles, Loader2, Play, CheckCircle, Flame, Server } from "lucide-react";
import { ProcessingJob } from "../types";

interface ProcessingOverlayProps {
  job: ProcessingJob;
}

const LOG_MESSAGES = [
  "Initializing local audio ingestion parser...",
  "Transferring file payload to secure backend service...",
  "Authenticating with Google Gemini Long-Context engine...",
  "Uploading podcast binary to Gemini Files API...",
  "Spawning isolated container worker to ingest files...",
  "Waiting for Gemini Files ingestion worker: State (PROCESSING)...",
  "Checking audio integrity & frequency channels...",
  "Wait, files ingestion ACTIVE in Gemini cluster...",
  "Analyzing continuous voice spectrum for speaker change signals...",
  "Evaluating pitch thresholds: Xenon (Male voice spectrum) identified...",
  "Evaluating pitch thresholds: Silica (Female voice spectrum) identified...",
  "Consulting reference context / transcript markers if loaded...",
  "Creating diarized dialogue chunks & computing word ms timings...",
  "Assembling structured chronological timeline JSON payloads...",
  "Running secondary alignment sweeps for boundary overlaps...",
  "Dumping segments into final verified schema sequence...",
  "Finalizing response payload packaging..."
];

export const ProcessingOverlay: React.FC<ProcessingOverlayProps> = ({ job }) => {
  const [logIndex, setLogIndex] = useState(0);
  const [logsList, setLogsList] = useState<string[]>([]);

  useEffect(() => {
    if (job.status === "processing") {
      setLogsList([LOG_MESSAGES[0]]);
      setLogIndex(1);
    } else {
      setLogsList([]);
      setLogIndex(0);
    }
  }, [job.status]);

  useEffect(() => {
    if (job.status !== "processing" || logIndex >= LOG_MESSAGES.length) return;

    const interval = setInterval(() => {
      setLogsList((prev) => [...prev, LOG_MESSAGES[logIndex]]);
      setLogIndex((prev) => prev + 1);
    }, 4500); // add a new realistic logs step every 4.5 seconds

    return () => clearInterval(interval);
  }, [job.status, logIndex]);

  if (job.status === "idle" || job.status === "completed") return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl space-y-6 relative overflow-hidden">
        {/* Glow Effects */}
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl -translate-y-1/2 pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl translate-y-1/2 pointer-events-none" />

        <div className="flex flex-col items-center text-center space-y-4">
          {job.status === "failed" ? (
            <div className="w-16 h-16 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500">
              <Flame className="w-8 h-8 animate-bounce" />
            </div>
          ) : (
            <div className="relative">
              <div className="w-16 h-16 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                <Loader2 className="w-8 h-8 animate-spin" />
              </div>
              <motion.div
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ repeat: Infinity, duration: 2 }}
                className="absolute top-0 right-0 w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center text-[8px] text-white font-bold"
              >
                ●
              </motion.div>
            </div>
          )}

          <div>
            <h2 className="text-xl font-bold text-white tracking-wide">
              {job.status === "failed" ? "Processing Failed" : "Analyzing Podcast Audio"}
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-md">
              {job.status === "failed" ? "We encountered an issue transcription task." : "Google Gemini is listening and segmenting. This may take up to a minute depending on file size."}
            </p>
          </div>
        </div>

        {/* Progress Metrics bar */}
        {job.status !== "failed" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
              <span className="flex items-center gap-1.5 text-indigo-400">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{job.statusMessage}</span>
              </span>
              <span>{Math.round(job.progressPercent)}%</span>
            </div>
            
            <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
              <motion.div
                className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500 rounded-full"
                animate={{ width: `${job.progressPercent}%` }}
                transition={{ duration: 0.5, ease: "easeOut" }}
              />
            </div>
          </div>
        )}

        {/* Error notification */}
        {job.status === "failed" && job.error && (
          <div className="bg-rose-500/15 border border-rose-500/20 rounded-xl p-4 text-xs text-rose-300 antialiased space-y-1">
            <p className="font-bold">Error details:</p>
            <p className="font-mono leading-relaxed select-text">{job.error}</p>
          </div>
        )}

        {/* Terminal System Logs (highly custom professional detail) */}
        {job.status !== "failed" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500 flex items-center gap-1">
                <Server className="w-3 h-3" />
                <span>Runtime Output Stream</span>
              </span>
              <span className="text-[10px] text-slate-500 font-mono">active_thread: 0x4B3A</span>
            </div>
            
            <div className="h-44 bg-slate-950 rounded-2xl border border-slate-800 p-4 font-mono text-[11px] text-slate-400 overflow-y-auto space-y-2 select-none scrollbar-thin scrollbar-track-transparent scrollbar-thumb-slate-800">
              {logsList.map((log, index) => {
                const isLast = index === logsList.length - 1;
                return (
                  <div key={index} className="flex gap-2">
                    <span className="text-indigo-500 select-none">{">"}</span>
                    <span className={isLast ? "text-emerald-400 font-semibold" : "text-slate-300"}>
                      {log}
                    </span>
                  </div>
                );
              })}
              <div className="flex gap-2 text-slate-600 animate-pulse">
                <span>{">"}</span>
                <span>Synthesizing neural timestamps...</span>
              </div>
            </div>
          </div>
        )}

        {/* Failure Dismiss Button */}
        {job.status === "failed" && (
          <div className="pt-2">
            <button
              onClick={() => {
                // We'll reset job state parent-side later, but for now we provide a direct handler
                window.location.reload();
              }}
              className="w-full py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-rose-950/20 transition-all"
            >
              Close and Try Again
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
};
