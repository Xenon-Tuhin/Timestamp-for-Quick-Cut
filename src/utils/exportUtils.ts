import { Segment } from "../types";

export function formatMsToTimestamp(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const m = minutes.toString().padStart(2, "0");
  const s = seconds.toString().padStart(2, "0");

  if (hours > 0) {
    const h = hours.toString().padStart(2, "0");
    return `${h}:${m}:${s}`;
  }
  return `${m}:${s}`;
}

export function formatMsToSrtTime(ms: number): string {
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const milliseconds = ms % 1000;

  const h = hours.toString().padStart(2, "0");
  const m = minutes.toString().padStart(2, "0");
  const s = seconds.toString().padStart(2, "0");
  const msStr = milliseconds.toString().padStart(3, "0");

  return `${h}:${m}:${s},${msStr}`;
}

export function exportToJSON(segments: Segment[]): string {
  // Return equivalent of JSON expected schema
  const cleanSegments = segments.map(({ speaker, start_ms, end_ms, text }) => ({
    speaker,
    start_ms,
    end_ms,
    text,
  }));
  return JSON.stringify({ segments: cleanSegments }, null, 2);
}

export function exportToCSV(segments: Segment[]): string {
  const headers = ["Speaker", "Start MS", "End MS", "Start ISO", "End ISO", "Dialogue Text"];
  const rows = segments.map((seg) => {
    const startIso = formatMsToTimestamp(seg.start_ms);
    const endIso = formatMsToTimestamp(seg.end_ms);
    // Escape quotes in text
    const escapedText = seg.text.replace(/"/g, '""');
    return `"${seg.speaker}",${seg.start_ms},${seg.end_ms},"${startIso}","${endIso}","${escapedText}"`;
  });
  return [headers.join(","), ...rows].join("\n");
}

export function exportToTXT(segments: Segment[]): string {
  return segments
    .map((seg) => {
      const timestamp = formatMsToTimestamp(seg.start_ms);
      return `[${timestamp}] ${seg.speaker}: ${seg.text}`;
    })
    .join("\n\n");
}

export function exportToSRT(segments: Segment[]): string {
  return segments
    .map((seg, idx) => {
      const seqNum = idx + 1;
      const startSrt = formatMsToSrtTime(seg.start_ms);
      const endSrt = formatMsToSrtTime(seg.end_ms);
      return `${seqNum}\n${startSrt} --> ${endSrt}\n${seg.text}`;
    })
    .join("\n\n");
}

export function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
