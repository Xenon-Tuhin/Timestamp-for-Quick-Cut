import React, { useState, useRef } from "react";
import { motion } from "motion/react";
import { Upload, FileText, Music, Sparkles, Cpu, Play } from "lucide-react";

interface UploadFormProps {
  onProcess: (file: File, transcript: string, model: string, apiKey: string) => void;
  onLoadSample: () => void;
  isProcessing: boolean;
}

export const UploadForm: React.FC<UploadFormProps> = ({
  onProcess,
  onLoadSample,
  isProcessing,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [transcript, setTranscript] = useState("");
  const [model, setModel] = useState("gemini-2.5-flash");
  const [apiKey, setApiKey] = useState(() => {
    return localStorage.getItem("gemini_api_key") || ((import.meta as any).env?.VITE_GEMINI_API_KEY as string) || "";
  });
  const [isDragActive, setIsDragActive] = useState(false);
  const [showTranscriptInput, setShowTranscriptInput] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const processSelectedFile = (selectedFile: File) => {
    const validTypes = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/m4a", "audio/x-m4a", "audio/mp4"];
    // M4A under some systems can be parsed as audio/x-m4a or audio/mp4. We also check file extension to be friendly:
    const ext = selectedFile.name.split(".").pop()?.toLowerCase();
    const isValidExt = ["mp3", "wav", "m4a", "mp4"].includes(ext || "");
    
    if (validTypes.includes(selectedFile.type) || isValidExt) {
      setFile(selectedFile);
    } else {
      alert("Invalid file format. Please upload an MP3, WAV, or M4A audio file.");
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processSelectedFile(e.target.files[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    if (!apiKey.trim()) {
      alert("Please enter your Gemini API Key in the AI Engine Setup panel to run client-side analysis.");
      return;
    }
    onProcess(file, transcript, model, apiKey.trim());
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="w-full max-w-4xl mx-auto"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Main Upload Area (Left 2 Columns) */}
          <div className="md:col-span-2 space-y-6">
            <div
              id="dropzone"
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={triggerFileSelect}
              className={`relative cursor-pointer transition-all duration-300 rounded-2xl border-2 border-dashed p-10 flex flex-col items-center justify-center text-center select-none min-h-[300px] h-full ${
                isDragActive
                  ? "border-emerald-500 bg-[#161B22] shadow-[0_0_15px_rgba(16,185,129,0.15)]"
                  : file
                  ? "border-[#2D333B] bg-[#161B22]/60"
                  : "border-[#1E2028] bg-[#0F111A]/60 hover:border-slate-500 hover:bg-[#161B22]/30"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept="audio/mp3,audio/mpeg,audio/wav,audio/x-wav,audio/m4a,audio/x-m4a,audio/mp4"
                onChange={handleFileChange}
                disabled={isProcessing}
              />

              {file ? (
                <div className="space-y-4">
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-400">
                    <Music className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-white truncate max-w-md text-lg">
                      {file.name}
                    </h3>
                    <p className="text-sm text-slate-400 mt-1">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB • Audio Ready
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFile(null);
                    }}
                    className="text-xs text-rose-400 hover:text-rose-300 underline font-medium"
                    disabled={isProcessing}
                  >
                    Remove and choose another
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-indigo-500/10 text-indigo-400">
                    <Upload className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-white text-lg">
                      Upload Podcast Audio
                    </h3>
                    <p className="text-sm text-slate-400 mt-1 max-w-sm">
                      Drag and drop your audio file here, or click to browse
                    </p>
                    <p className="text-xs text-slate-500 mt-2">
                      Supports MP3, WAV, M4A (Max 100MB)
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Configuration Parameters Panel (Right Column) */}
          <div className="bg-[#0F111A] border border-[#1E2028] rounded-2xl p-6 space-y-6 flex flex-col justify-between">
            <div className="space-y-6">
              <div className="flex items-center gap-2 pb-2 border-b border-[#1E2028]">
                <Sparkles className="w-5 h-5 text-indigo-400" />
                <h3 className="font-semibold text-white">AI Engine Setup</h3>
              </div>

              {/* API Key Parameter */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-[#8B949E] uppercase tracking-wider">
                    Gemini API Key
                  </label>
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    referrerPolicy="no-referrer"
                    className="text-[10px] text-indigo-400 hover:underline"
                  >
                    Get free key
                  </a>
                </div>
                <input
                  type="password"
                  placeholder="Paste your API key here..."
                  value={apiKey}
                  onChange={(e) => {
                    const val = e.target.value;
                    setApiKey(val);
                    localStorage.setItem("gemini_api_key", val);
                  }}
                  className="w-full bg-[#0A0B10] border border-[#1E2028] text-xs text-white rounded-xl p-3 focus:outline-none focus:border-indigo-500 placeholder:text-slate-600 transition-all font-mono"
                  disabled={isProcessing}
                />
                {!apiKey && (
                  <p className="text-[10px] text-amber-500/80 leading-normal">
                    * Required for diarization. Your key is saved locally in your browser.
                  </p>
                )}
              </div>

              {/* Model Choice */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#8B949E] uppercase tracking-wider">
                  Gemini Model Selection
                </label>
                <div className="space-y-2">
                  <label
                    onClick={() => setModel("gemini-2.5-flash")}
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                      model === "gemini-2.5-flash"
                        ? "bg-indigo-500/10 border-indigo-500 text-white"
                        : "bg-[#0A0B10]/40 border-[#1E2028] text-[#8B949E] hover:bg-[#161B22]/40"
                    }`}
                  >
                    <Cpu className={`w-4 h-4 mt-0.5 ${model === "gemini-2.5-flash" ? "text-indigo-400" : ""}`} />
                    <div className="text-left">
                      <p className="text-xs font-semibold">Gemini 2.5 Flash</p>
                      <p className="text-[10px] text-[#8B949E] mt-0.5">Speed-optimized audio processing & indexing</p>
                    </div>
                  </label>

                  <label
                    onClick={() => setModel("gemini-2.5-pro")}
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                      model === "gemini-2.5-pro"
                        ? "bg-emerald-500/10 border-emerald-500 text-white"
                        : "bg-[#0A0B10]/40 border-[#1E2028] text-[#8B949E] hover:bg-[#161B22]/40"
                    }`}
                  >
                    <Cpu className={`w-4 h-4 mt-0.5 ${model === "gemini-2.5-pro" ? "text-emerald-400" : ""}`} />
                    <div className="text-left">
                      <p className="text-xs font-semibold">Gemini 2.5 Pro</p>
                      <p className="text-[10px] text-[#8B949E] mt-0.5">High-accuracy reasoner for precise dialogue turns</p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Toggle optional transcript */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowTranscriptInput(!showTranscriptInput)}
                  className="flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
                >
                  <FileText className="w-4 h-4 text-sky-400" />
                  <span>{showTranscriptInput ? "Hide Reference Script" : "Add Reference Script (Optional)"}</span>
                </button>
              </div>
            </div>

            {/* Submit / Sample triggers */}
            <div className="space-y-2 mt-auto">
              <button
                type="submit"
                disabled={!file || isProcessing}
                className={`w-full py-3 px-4 rounded-xl font-medium tracking-wide flex items-center justify-center gap-2 shadow-lg transition-all ${
                  file && !isProcessing
                    ? "bg-indigo-600 hover:bg-indigo-500 text-white hover:shadow-indigo-500/20"
                    : "bg-[#161B22] text-[#8B949E] cursor-not-allowed"
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>Analyze Podcast Audio</span>
              </button>

              <button
                type="button"
                onClick={onLoadSample}
                disabled={isProcessing}
                className="w-full py-2.5 px-4 rounded-xl border border-[#1E2028] text-[#8B949E] hover:text-white hover:bg-[#161B22] text-xs font-medium transition-all flex items-center justify-center gap-2"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Explore with Studio Demo</span>
              </button>
            </div>
          </div>
        </div>

        {/* Expandable Transcript reference script block */}
        {showTranscriptInput && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-[#0F111A] border border-[#1E2028] rounded-2xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-300">
                <FileText className="w-4 h-4 text-sky-400" />
                <span className="text-sm font-semibold">Reference Transcript or Script</span>
              </div>
              <span className="text-[10px] text-[#8B949E]">Assists speaker accuracy & timeline boundaries</span>
            </div>
            <textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Paste custom transcripts, script dialogues, or speaker guidance here to guide the diarization and text correction engine..."
              className="w-full h-32 bg-[#0A0B10] border border-[#2D333B] rounded-xl p-3 text-xs text-[#E4E6EB] placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
              disabled={isProcessing}
            />
          </motion.div>
        )}
      </form>
    </motion.div>
  );
};
