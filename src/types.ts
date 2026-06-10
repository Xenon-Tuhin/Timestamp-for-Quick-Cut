export interface Segment {
  id: string;
  speaker: "Xenon" | "Silica";
  start_ms: number;
  end_ms: number;
  text: string;
}

export interface ProcessingJob {
  status: "idle" | "uploading" | "processing" | "completed" | "failed";
  progressPercent: number;
  statusMessage: string;
  error?: string;
}

export type ExportFormat = "JSON" | "CSV" | "TXT" | "SRT";
