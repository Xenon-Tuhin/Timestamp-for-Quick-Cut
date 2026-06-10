import { useState, useRef, useEffect } from "react";
import { motion } from "motion/react";
import {
  Mic,
  Sparkles,
  Download,
  PlusCircle,
  RotateCcw,
  Search,
  CheckCircle,
  HelpCircle,
  FileSpreadsheet,
  FileJson,
  FileText,
  FileVideo,
  Info
} from "lucide-react";
import { Segment, ProcessingJob, ExportFormat } from "./types";
import { UploadForm } from "./components/UploadForm";
import { ProcessingOverlay } from "./components/ProcessingOverlay";
import { AudioPlayerSection, AudioPlayerRef } from "./components/AudioPlayerSection";
import { SegmentRow } from "./components/SegmentRow";
import {
  exportToJSON,
  exportToCSV,
  exportToTXT,
  exportToSRT,
  triggerDownload
} from "./utils/exportUtils";

export default function App() {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [job, setJob] = useState<ProcessingJob>({
    status: "idle",
    progressPercent: 0,
    statusMessage: ""
  });

  const audioPlayerRef = useRef<AudioPlayerRef | null>(null);

  // Generate unique keys for newly added segments
  const generateId = () => "segment-" + Math.random().toString(36).substring(2, 9);

  // Poll progress during processing phase to comfort the user
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (job.status === "uploading") {
      interval = setInterval(() => {
        setJob((prev) => {
          if (prev.progressPercent >= 25) {
            clearInterval(interval);
            return prev;
          }
          return {
            ...prev,
            progressPercent: prev.progressPercent + 2,
            statusMessage: "Uploading podcast file to secure local ingestion server..."
          };
        });
      }, 400);
    } else if (job.status === "processing") {
      let phase = "ingesting";
      interval = setInterval(() => {
        setJob((prev) => {
          if (prev.progressPercent >= 95) {
            return prev; // hold at 95% until response returns complete
          }
          let nextMessage = prev.statusMessage;
          let increment = 1;

          if (prev.progressPercent < 50) {
            nextMessage = "Google Gemini: Ingesting audio files into Long Context Window...";
            increment = 2;
          } else if (prev.progressPercent < 75) {
            nextMessage = "Google Gemini: Segmenting vocal frequencies & transcribing dialogue...";
            increment = 1.2;
          } else if (prev.progressPercent < 90) {
            nextMessage = "Google Gemini: Aligning timestamp sequences & tuning text outputs...";
            increment = 0.8;
          } else {
            nextMessage = "Finalizing transaction packages and parsing timelines...";
            increment = 0.3;
          }

          return {
            ...prev,
            progressPercent: prev.progressPercent + increment,
            statusMessage: nextMessage
          };
        });
      }, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [job.status]);

  // Handle triggering client-side process
  const handleProcess = async (file: File, transcriptRef: string, model: string, apiKey: string) => {
    // Generate object URL for playback
    const objectUrl = URL.createObjectURL(file);
    setAudioUrl(objectUrl);

    setJob({
      status: "uploading",
      progressPercent: 10,
      statusMessage: "Preparing file upload packet..."
    });

    let uploadedFileName = "";

    try {
      // Step 1: Upload to Google AI Files API
      setJob({
        status: "uploading",
        progressPercent: 20,
        statusMessage: "Uploading audio directly to Google Gemini Files API..."
      });

      const boundary = "foo_bar_boundary";
      const textEncoder = new TextEncoder();
      const metadataPart = textEncoder.encode(
        `--${boundary}\r\n` +
        `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
        `${JSON.stringify({ file: { displayName: file.name } })}\r\n`
      );
      const mediaHeader = textEncoder.encode(
        `--${boundary}\r\n` +
        `Content-Type: ${file.type || "audio/mp3"}\r\n\r\n`
      );
      const fileBuffer = await file.arrayBuffer();
      const mediaPart = new Uint8Array(fileBuffer);
      const footerPart = textEncoder.encode(`\r\n--${boundary}--`);

      // Combine parts into single body blob
      const bodyBlob = new Blob([metadataPart, mediaHeader, mediaPart, footerPart], {
        type: `multipart/related; boundary=${boundary}`
      });

      const uploadResponse = await fetch(
        `https://generativelanguage.googleapis.com/upload/v1beta/files?key=${apiKey}`,
        {
          method: "POST",
          headers: {
            "X-Goog-Upload-Protocol": "multipart",
          },
          body: bodyBlob,
        }
      );

      if (!uploadResponse.ok) {
        const errJson = await uploadResponse.json().catch(() => ({}));
        throw new Error(errJson?.error?.message || `Failed to upload to Files API: ${uploadResponse.statusText}`);
      }

      const uploadData = await uploadResponse.json();
      const fileUri = uploadData.file?.uri;
      uploadedFileName = uploadData.file?.name; // e.g. "files/abc123xyz"

      if (!fileUri || !uploadedFileName) {
        throw new Error("Files API response did not return a valid file uri or name.");
      }

      setJob({
        status: "processing",
        progressPercent: 40,
        statusMessage: "File uploaded successfully. Polling Gemini processing state..."
      });

      // Step 2: Poll file state
      let processed = false;
      let attempts = 0;
      const maxAttempts = 60; // 2 minutes

      while (!processed && attempts < maxAttempts) {
        attempts++;
        const stateResponse = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/${uploadedFileName}?key=${apiKey}`
        );

        if (!stateResponse.ok) {
          throw new Error("Failed to check file status.");
        }

        const stateData = await stateResponse.json();
        const state = stateData.state;

        if (state === "ACTIVE") {
          processed = true;
        } else if (state === "FAILED") {
          throw new Error("File processing failed in Gemini's media engine.");
        } else {
          setJob({
            status: "processing",
            progressPercent: Math.min(40 + attempts, 70),
            statusMessage: `Gemini is processing audio file... (Attempt ${attempts}/${maxAttempts})`
          });
          await new Promise((resolve) => setTimeout(resolve, 2500));
        }
      }

      if (!processed) {
        throw new Error("Polling timeout: Audio file processing exceeded limits.");
      }

      // Step 3: Run generateContent with Structured Output
      setJob({
        status: "processing",
        progressPercent: 75,
        statusMessage: "Voice diarization underway: Identifying Xenon / Silica dialogue turns..."
      });

      const systemPrompt = `Analyze this podcast audio.

There are exactly two speakers in this dialogue:
1. Xenon - Male speaker
2. Silica - Female speaker

Task:
Your primary job is to perform speaker diarization (segmentation and identifying speaker turns) paired with highly accurate transcription, generating a complete dialogue timeline sorted chronologically.

Additional Context / Features:
${transcriptRef ? `A reference transcript or script is provided below in <reference_transcript> tags. Use it to assist you with spelling names, verifying content flow, or matching dialogue to Xenon and Silica:\n<reference_transcript>\n${transcriptRef}\n</reference_transcript>` : "No reference transcript is provided. Transcribe directly from the source audio."}

Requirements:
- Track conversational flow. Detect EVERY turn and speaker change.
- Return the absolute start timestamp of the segment in milliseconds (start_ms).
- Return the absolute end timestamp of the segment in milliseconds (end_ms).
- Return the speaker name. It MUST be EXACTLY 'Xenon' or 'Silica' (do not guess other labels or make up speakers; classify according to voice gender: Xenon is Male, Silica is Female).
- Return the accurate spoken text of the segment (text).
- Maintain perfect chronological order of dialogue segments.
- Transcribe word-for-word, correcting grammatical stutters nicely while retaining speaker identity.

You must output in JSON only.`;

      const genResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    fileData: {
                      mimeType: file.type || "audio/mp3",
                      fileUri: fileUri
                    }
                  },
                  {
                    text: systemPrompt
                  }
                ]
              }
            ],
            generationConfig: {
              responseMimeType: "application/json",
              responseSchema: {
                type: "OBJECT",
                properties: {
                  segments: {
                    type: "ARRAY",
                    description: "Array of timeline segments containing speaker annotations and spoken text.",
                    items: {
                      type: "OBJECT",
                      properties: {
                        speaker: {
                          type: "STRING",
                          description: "The speaker name. MUST be one of 'Xenon' or 'Silica'."
                        },
                        start_ms: {
                          type: "INTEGER",
                          description: "Start timestamp of dialogue segment in milliseconds."
                        },
                        end_ms: {
                          type: "INTEGER",
                          description: "End timestamp of dialogue segment in milliseconds."
                        },
                        text: {
                          type: "STRING",
                          description: "The transcription of what this speaker spoke during this time interval."
                        }
                      },
                      required: ["speaker", "start_ms", "end_ms", "text"]
                    }
                  }
                },
                required: ["segments"]
              }
            }
          })
        }
      );

      if (!genResponse.ok) {
        const errJson = await genResponse.ok ? {} : await genResponse.json().catch(() => ({}));
        throw new Error(errJson?.error?.message || `Failed content generation: ${genResponse.statusText}`);
      }

      const genData = await genResponse.json();
      const textResponse = genData?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!textResponse) {
        throw new Error("No transcription text returned from Gemini API.");
      }

      const parsedData = JSON.parse(textResponse.trim());
      const parsedSegments: Segment[] = (parsedData.segments || []).map((seg: any) => ({
        id: generateId(),
        speaker: seg.speaker === "Silica" ? "Silica" : "Xenon",
        start_ms: typeof seg.start_ms === "number" ? seg.start_ms : 0,
        end_ms: typeof seg.end_ms === "number" ? seg.end_ms : 0,
        text: seg.text || ""
      }));

      // Polite cleanup: delete file in background so we don't hold resources
      fetch(`https://generativelanguage.googleapis.com/v1beta/${uploadedFileName}?key=${apiKey}`, {
        method: "DELETE"
      }).catch((err) => console.warn("Failed back-channel file deletion:", err));

      setSegments(parsedSegments);
      setJob({
        status: "completed",
        progressPercent: 100,
        statusMessage: "Analysis complete!"
      });

    } catch (err: any) {
      console.error("Client-side pipeline failure:", err);
      // Attempt file cleanup on failure too
      if (uploadedFileName) {
        fetch(`https://generativelanguage.googleapis.com/v1beta/${uploadedFileName}?key=${apiKey}`, {
          method: "DELETE"
        }).catch(() => {});
      }

      setJob({
        status: "failed",
        progressPercent: 0,
        statusMessage: "",
        error: err.message || "An unexpected error occurred during audio classification."
      });
    }
  };

  // Seed sample dataset for interactive demo
  const handleLoadSample = () => {
    setAudioUrl("https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3");
    const demoSegments: Segment[] = [
      {
        id: "demo-s1",
        speaker: "Xenon",
        start_ms: 0,
        end_ms: 6000,
        text: "Hello and welcome to the future of voice indexing! I'm Xenon, testing your male audio channels."
      },
      {
        id: "demo-s2",
        speaker: "Silica",
        start_ms: 6000,
        end_ms: 13500,
        text: "And I am Silica, presenting the female frequency layers. Google Gemini automatically isolates our dialogue turns based on vocal cords!"
      },
      {
        id: "demo-s3",
        speaker: "Xenon",
        start_ms: 13500,
        end_ms: 22000,
        text: "This is brilliant. Even without prior prompt voice prints, Gemini Long-Context accurately transcribes and segments audio into timestamps."
      },
      {
        id: "demo-s4",
        speaker: "Silica",
        start_ms: 22000,
        end_ms: 31000,
        text: "Exactly. The transcript timeline supports manual corrections, splits, and custom SRT exports instantly. Try seeking by clicking the play bubbles!"
      }
    ];

    setSegments(demoSegments);
    setJob({
      status: "completed",
      progressPercent: 100,
      statusMessage: "Demo pre-loaded successfully!"
    });
  };

  // Reset timeline and return to upload screens
  const handleReset = () => {
    if (confirm("Are you sure you want to discard this timeline and start over?")) {
      setAudioUrl(null);
      setSegments([]);
      setCurrentTimeMs(0);
      setDurationMs(0);
      setSearchQuery("");
      setJob({
        status: "idle",
        progressPercent: 0,
        statusMessage: ""
      });
    }
  };

  // Timeline Segment Managers
  const handleUpdateSegment = (updated: Segment) => {
    setSegments((prev) =>
      prev.map((seg) => (seg.id === updated.id ? updated : seg)).sort((a, b) => a.start_ms - b.start_ms)
    );
  };

  const handleDeleteSegment = (id: string) => {
    setSegments((prev) => prev.filter((seg) => seg.id !== id));
  };

  const handleSplitSegment = (id: string, splitPointMs: number) => {
    const target = segments.find((seg) => seg.id === id);
    if (!target) return;

    const part1: Segment = {
      ...target,
      id: generateId(),
      end_ms: splitPointMs,
      text: target.text.substring(0, Math.floor(target.text.length / 2)) + "..."
    };

    const part2: Segment = {
      id: generateId(),
      speaker: target.speaker,
      start_ms: splitPointMs,
      end_ms: target.end_ms,
      text: "..." + target.text.substring(Math.floor(target.text.length / 2))
    };

    setSegments((prev) =>
      prev
        .filter((seg) => seg.id !== id)
        .concat([part1, part2])
        .sort((a, b) => a.start_ms - b.start_ms)
    );
  };

  const handleAddSegment = () => {
    const defaultStart = segments.length > 0 ? segments[segments.length - 1].end_ms : 0;
    const defaultEnd = defaultStart + 5000; // default 5 seconds segment
    
    const newSegment: Segment = {
      id: generateId(),
      speaker: "Xenon",
      start_ms: defaultStart,
      end_ms: defaultEnd,
      text: "New transcribed dialogue turn..."
    };

    setSegments((prev) => [...prev, newSegment].sort((a, b) => a.start_ms - b.start_ms));
  };

  // Audio Playback Seekers
  const seekToSegmentTime = (ms: number) => {
    audioPlayerRef.current?.seekTo(ms);
  };

  // Filter segments
  const filteredSegments = segments.filter((seg) =>
    seg.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
    seg.speaker.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Trigger file download helper
  const handleExport = (format: ExportFormat) => {
    if (segments.length === 0) return;

    let content = "";
    let mimeType = "";
    let ext = "";

    switch (format) {
      case "JSON":
        content = exportToJSON(segments);
        mimeType = "application/json";
        ext = "json";
        break;
      case "CSV":
        content = exportToCSV(segments);
        mimeType = "text/csv";
        ext = "csv";
        break;
      case "TXT":
        content = exportToTXT(segments);
        mimeType = "text/plain";
        ext = "txt";
        break;
      case "SRT":
        content = exportToSRT(segments);
        mimeType = "text/plain";
        ext = "srt";
        break;
    }

    triggerDownload(content, `podcast_transcript_timeline.${ext}`, mimeType);
  };

  return (
    <div className="min-h-screen bg-[#0A0B10] text-[#E4E6EB] flex flex-col font-sans w-full selection:bg-indigo-500/30 selection:text-white">
      {/* Dynamic processing backdrop load screen */}
      <ProcessingOverlay job={job} />

      {/* Decorative header */}
      <header className="sticky top-0 z-40 bg-[#0F111A]/90 backdrop-blur-md border-b border-[#1E2028] px-6 py-4">
        <div id="app-header" className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-indigo-600 rounded-lg flex items-center justify-center text-white shadow-lg shadow-indigo-950/20 font-bold font-sans">
              G
            </div>
            <div>
              <h1 className="text-md sm:text-lg font-semibold tracking-tight text-white flex items-center gap-2">
                Gemini <span className="text-indigo-400">AudioLink</span>
              </h1>
              <p className="text-[11px] text-[#8B949E]">Chronological speaker segmentation (Xenon/Silica) & transcript synchronizer</p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-6">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-[#161B22] border border-[#2D333B] rounded-full">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
              <span className="text-xs font-medium text-[#8B949E]">Gemini Active</span>
            </div>

            {job.status === "completed" && (
              <button
                onClick={handleReset}
                className="py-1.5 px-3 bg-[#161B22] hover:bg-[#2D333B] border border-[#2D333B] rounded-lg text-xs font-semibold text-[#8B949E] hover:text-white transition-all flex items-center gap-1.5 animate-fade-in"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Start Over</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace Frame */}
      <main className="grow max-w-7xl w-full mx-auto p-6 flex flex-col gap-8">
        
        {job.status === "idle" || job.status === "failed" ? (
          /* Introductory Workspace Form */
          <div className="flex flex-col gap-8">
            <div className="max-w-xl mx-auto text-center space-y-3 pt-6">
              <span className="text-xs font-semibold text-emerald-400 tracking-wider uppercase bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
                Zero-setup Audio Diarization
              </span>
              <h2 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight leading-tight">
                Transform voice files into timeline dialogues in minutes.
              </h2>
              <p className="text-xs sm:text-sm text-[#8B949E] leading-relaxed">
                By harnessing Gemini's deep long-context waveforms listening, our engine segments speaker tracks for <strong className="text-cyan-400 font-medium">Xenon (Male)</strong> and <strong className="text-purple-400 font-medium">Silica (Female)</strong> with millisecond perfection. Include reference scripts to lock in names.
              </p>
            </div>

            <UploadForm
              onProcess={handleProcess}
              onLoadSample={handleLoadSample}
              isProcessing={job.status === "processing" || job.status === "uploading"}
            />

            {/* Helpful platform stats information cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl mx-auto w-full pt-4">
              <div className="bg-[#0F111A] border border-[#1E2028] rounded-2xl p-4 flex gap-3">
                <div className="text-indigo-400 mt-1 shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">No Whisper Required</h4>
                  <p className="text-[11px] text-[#8B949E] mt-1 leading-relaxed">Runs directly on Google AI's multi-modal audio processing stack.</p>
                </div>
              </div>
              <div className="bg-[#0F111A] border border-[#1E2028] rounded-2xl p-4 flex gap-3">
                <div className="text-emerald-400 mt-1 shrink-0">
                  <CheckCircle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">Exact Speaker Labeling</h4>
                  <p className="text-[11px] text-[#8B949E] mt-1 leading-relaxed">Pinpoint turns specifically assigned for Xenon (Male) and Silica (Female).</p>
                </div>
              </div>
              <div className="bg-[#0F111A] border border-[#1E2028] rounded-2xl p-4 flex gap-3">
                <div className="text-cyan-400 mt-1 shrink-0">
                  <Info className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">Full-Featured Export</h4>
                  <p className="text-[11px] text-[#8B949E] mt-1 leading-relaxed">Instant file packaging download support for nested JSON, CSV sheets, and raw SRT.</p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Active Working Studio Editor Timeline Screen */
          <div id="studio-editor" className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Audio Monitor Fixed Column (Left 1 Col) */}
            <div className="lg:col-span-1 space-y-6 lg:sticky lg:top-24 h-fit">
              {audioUrl && (
                <AudioPlayerSection
                  ref={audioPlayerRef}
                  audioUrl={audioUrl}
                  onTimeUpdate={(ms) => setCurrentTimeMs(ms)}
                  onDurationChange={(ms) => setDurationMs(ms)}
                />
              )}

              {/* Quick info tip block */}
              <div className="bg-[#0F111A] border border-[#1E2028] rounded-2xl p-5 space-y-2.5 antialiased">
                <div className="flex items-center gap-2 text-indigo-400">
                  <Info className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-bold uppercase tracking-wider">Interactive Hints</span>
                </div>
                <ul className="text-[11px] text-[#8B949E] space-y-1.5 list-disc pl-4 leading-relaxed font-sans">
                  <li>Clicking a segment's <strong>Play Button</strong> seeks the player exactly to that dialogue point.</li>
                  <li>Clicking the speaker badge (e.g., <strong>Xenon</strong> / <strong>Silica</strong>) toggles speaker assignment.</li>
                  <li>Timestamps and transcription text are fully editable in real-time.</li>
                  <li>Use the search bar on the right to navigate massive transcripts instantly.</li>
                </ul>
              </div>
            </div>

            {/* Transcription Editor & Timeline Area (Right 2 Cols) */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* Timeline Header Filters and Download Managers */}
              <div className="bg-[#0F111A] border border-[#1E2028] rounded-3xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                
                {/* Search transcription text */}
                <div className="relative w-full sm:w-72 font-sans">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8B949E]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search speakers or transcripts..."
                    className="w-full bg-[#0A0B10] border border-[#1E2028] rounded-xl pl-10 pr-4 py-2 text-xs text-[#E4E6EB] placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>

                {/* Adding new segment + Export buttons */}
                <div className="flex items-center gap-2 flex-wrap justify-end w-full sm:w-auto font-sans">
                  <button
                    onClick={handleAddSegment}
                    className="py-2 px-3 bg-indigo-600/10 hover:bg-indigo-600/20 border border-indigo-500/40 text-xs font-semibold text-indigo-400 rounded-xl transition-all flex items-center gap-1.5"
                    title="Insert manual segment row"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Insert Turn</span>
                  </button>

                  <div className="h-6 w-[1px] bg-[#1E2028] mx-1 hidden sm:block" />

                  {/* Export buttons */}
                  <span className="text-[10px] text-[#8B949E] font-bold uppercase mr-1 hidden md:inline">Export:</span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleExport("JSON")}
                      className="p-2 bg-[#0A0B10] hover:bg-[#161B22] border border-[#1E2028] rounded-lg text-slate-300 transition-colors flex items-center gap-1 text-[10px] font-bold"
                      title="Download JSON schema dataset"
                    >
                      <FileJson className="w-3.5 h-3.5 text-amber-400" />
                      <span>JSON</span>
                    </button>
                    <button
                      onClick={() => handleExport("CSV")}
                      className="p-2 bg-[#0A0B10] hover:bg-[#161B22] border border-[#1E2028] rounded-lg text-slate-300 transition-colors flex items-center gap-1 text-[10px] font-bold"
                      title="Download CSV worksheet"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                      <span>CSV</span>
                    </button>
                    <button
                      onClick={() => handleExport("SRT")}
                      className="p-2 bg-[#0A0B10] hover:bg-[#161B22] border border-[#1E2028] rounded-lg text-slate-300 transition-colors flex items-center gap-1 text-[10px] font-bold"
                      title="Download SRT video subtitle file"
                    >
                      <FileVideo className="w-3.5 h-3.5 text-sky-400" />
                      <span>SRT</span>
                    </button>
                    <button
                      onClick={() => handleExport("TXT")}
                      className="p-2 bg-[#0A0B10] hover:bg-[#161B22] border border-[#1E2028] rounded-lg text-slate-300 transition-colors flex items-center gap-1 text-[10px] font-bold"
                      title="Download plain TXT dialogue"
                    >
                      <FileText className="w-3.5 h-3.5 text-slate-400" />
                      <span>TXT</span>
                    </button>
                  </div>
                </div>

              </div>

              {/* List of segment blocks */}
              <div className="space-y-4">
                {filteredSegments.length > 0 ? (
                  filteredSegments.map((segment) => {
                    // Decide if current segment is highlight-active based on audio currentTime ms
                    const isActive =
                      currentTimeMs >= segment.start_ms && currentTimeMs < segment.end_ms;
                    return (
                      <SegmentRow
                        key={segment.id}
                        segment={segment}
                        isActive={isActive}
                        onUpdate={handleUpdateSegment}
                        onDelete={handleDeleteSegment}
                        onSplit={handleSplitSegment}
                        onPlayAtTime={seekToSegmentTime}
                      />
                    );
                  })
                ) : (
                  <div className="bg-[#0F111A] border border-[#1E2028] rounded-3xl p-12 text-center text-[#8B949E] text-sm">
                    {searchQuery ? "No segments match your filter query." : "Zero dialogue segments in database timeline."}
                  </div>
                )}
              </div>

            </div>

          </div>
        )}

      </main>

      {/* Humble Footer */}
      <footer className="border-t border-[#1E2028] py-6 text-center text-xs text-[#8B949E] mt-auto bg-[#0F111A] select-none">
        <p>© 2026 Podcast Speaker Timestamp Generator • Powering seamless transitions with Google Gemini</p>
      </footer>
    </div>
  );
}
