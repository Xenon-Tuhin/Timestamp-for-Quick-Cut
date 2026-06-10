import React, { useRef, useImperativeHandle, forwardRef, useState, useEffect } from "react";
import { Play, Pause, RotateCcw, FastForward, Rewind, Volume2 } from "lucide-react";
import { formatMsToTimestamp } from "../utils/exportUtils";

interface AudioPlayerSectionProps {
  audioUrl: string;
  onTimeUpdate: (ms: number) => void;
  onDurationChange: (ms: number) => void;
}

export interface AudioPlayerRef {
  seekTo: (ms: number) => void;
  play: () => void;
}

export const AudioPlayerSection = forwardRef<AudioPlayerRef, AudioPlayerSectionProps>(
  ({ audioUrl, onTimeUpdate, onDurationChange }, ref) => {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [playbackRate, setPlaybackRate] = useState(1);
    const [volume, setVolume] = useState(1);

    // Expose control methods to the parent
    useImperativeHandle(ref, () => ({
      seekTo: (ms: number) => {
        if (audioRef.current) {
          const secs = ms / 1000;
          audioRef.current.currentTime = secs;
          setCurrentTime(ms);
          if (!isPlaying) {
            audioRef.current.play();
            setIsPlaying(true);
          }
        }
      },
      play: () => {
        if (audioRef.current && !isPlaying) {
          audioRef.current.play();
          setIsPlaying(true);
        }
      }
    }));

    useEffect(() => {
      // Re-initialize state when URL changes
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setPlaybackRate(1);
    }, [audioUrl]);

    const togglePlay = () => {
      if (!audioRef.current) return;
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.play();
        setIsPlaying(true);
      }
    };

    const handleTimeUpdate = () => {
      if (!audioRef.current) return;
      const ms = Math.floor(audioRef.current.currentTime * 1000);
      setCurrentTime(ms);
      onTimeUpdate(ms);
    };

    const handleLoadedMetadata = () => {
      if (!audioRef.current) return;
      const ms = Math.floor(audioRef.current.duration * 1000);
      setDuration(ms);
      onDurationChange(ms);
    };

    const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!audioRef.current) return;
      const pct = parseFloat(e.target.value);
      const targetSecs = (pct / 100) * (duration / 1000);
      audioRef.current.currentTime = targetSecs;
      setCurrentTime(targetSecs * 1000);
    };

    const skipSeconds = (secs: number) => {
      if (!audioRef.current) return;
      let target = audioRef.current.currentTime + secs;
      if (target < 0) target = 0;
      if (target > audioRef.current.duration) target = audioRef.current.duration;
      audioRef.current.currentTime = target;
      setCurrentTime(target * 1000);
    };

    const handleSpeedChange = () => {
      if (!audioRef.current) return;
      let nextRate = 1;
      if (playbackRate === 1) nextRate = 1.25;
      else if (playbackRate === 1.25) nextRate = 1.5;
      else if (playbackRate === 1.5) nextRate = 1.75;
      else if (playbackRate === 1.75) nextRate = 2;
      else nextRate = 1;

      setPlaybackRate(nextRate);
      audioRef.current.playbackRate = nextRate;
    };

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!audioRef.current) return;
      const vol = parseFloat(e.target.value);
      setVolume(vol);
      audioRef.current.volume = vol;
    };

    return (
      <div className="bg-[#0F111A] border border-[#1E2028] rounded-3xl p-6 shadow-xl space-y-4">
        {/* Hidden native player */}
        <audio
          ref={audioRef}
          src={audioUrl}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={() => setIsPlaying(false)}
        />

        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          {/* File summary metadata info */}
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
              <Play className={`w-5 h-5 ${isPlaying ? "animate-pulse" : ""}`} />
            </div>
            <div className="text-left">
              <p className="text-sm font-semibold text-white truncate max-w-xs font-sans">Podcast Timeline Audio Monitor</p>
              <p className="text-xs text-[#8B949E] font-sans">Synced to Editor Segment Highlight Engine</p>
            </div>
          </div>

          {/* Dedicated Studio Audio Controls */}
          <div className="flex items-center gap-4">
            <button
              onClick={() => skipSeconds(-10)}
              className="p-3 bg-[#0A0B10] hover:bg-[#161B22] text-[#8B949E] hover:text-white rounded-xl border border-[#1E2028] transition-all flex items-center justify-center"
              title="Rewind 10s"
            >
              <Rewind className="w-4 h-4" />
            </button>

            <button
              onClick={togglePlay}
              className="p-4 bg-indigo-600 hover:bg-indigo-550 text-white rounded-full shadow-lg shadow-indigo-950/20 mix-blend-screen hover:scale-105 transition-all flex items-center justify-center"
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-white ml-0.5" />}
            </button>

            <button
              onClick={() => skipSeconds(10)}
              className="p-3 bg-[#0A0B10] hover:bg-[#161B22] text-[#8B949E] hover:text-white rounded-xl border border-[#1E2028] transition-all flex items-center justify-center"
              title="Fast Forward 10s"
            >
              <FastForward className="w-4 h-4" />
            </button>

            <button
              onClick={handleSpeedChange}
              className="py-2 px-3.5 bg-[#0A0B10] hover:bg-[#161B22] text-[#8B949E] hover:text-white font-mono text-xs rounded-xl border border-[#1E2028] transition-all"
              title="Cycle Speed"
            >
              {playbackRate}x
            </button>
          </div>

          {/* Volume control slider */}
          <div className="flex items-center gap-2.5 w-40">
            <Volume2 className="w-4 h-4 text-[#8B949E]" />
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={handleVolumeChange}
              className="w-full h-1 bg-[#0A0B10] rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>
        </div>

        {/* Playback Seek Bar and Progress Timeline */}
        <div className="space-y-2 pt-2 border-t border-[#1E2028]">
          <div className="flex items-center justify-between text-xs font-mono text-[#8B949E]">
            <span>{formatMsToTimestamp(currentTime)}</span>
            <span>{formatMsToTimestamp(duration)}</span>
          </div>

          <div className="relative">
            <input
              type="range"
              min="0"
              max="100"
              value={duration > 0 ? (currentTime / duration) * 100 : 0}
              onChange={handleSeekChange}
              className="w-full h-2 bg-[#0A0B10] rounded-lg appearance-none cursor-pointer accent-indigo-500 hover:accent-indigo-400 transition-colors"
            />
          </div>
        </div>
      </div>
    );
  }
);

AudioPlayerSection.displayName = "AudioPlayerSection";
