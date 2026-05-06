/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Upload, 
  Play, 
  Pause, 
  Download, 
  Settings, 
  Hash, 
  RefreshCcw, 
  Mic,
  Zap,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import { TranscriptionService, TranscriptionResult, TranscriptWord } from "./services/transcriptionService";
import { cn } from "./lib/utils";

export default function App() {
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [result, setResult] = useState<TranscriptionResult | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const transcriptionService = new TranscriptionService();

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 50 * 1024 * 1024) {
        setError("File size too large. Max 50MB. For best results with AI, keep it under 20MB or use compressed MP3.");
        return;
      }
      setAudioFile(file);
      setAudioUrl(URL.createObjectURL(file));
      setResult(null);
      setError(null);
    }
  };

  const processAudio = async () => {
    if (!audioFile) return;

    setIsTranscribing(true);
    setError(null);

    try {
      const reader = new FileReader();
      reader.readAsDataURL(audioFile);
      reader.onload = async () => {
        const base64String = (reader.result as string).split(",")[1];
        try {
          const transcription = await transcriptionService.transcribeAudio(
            base64String,
            audioFile.type
          );
          setResult(transcription);
        } catch (err) {
          console.error(err);
          setError("Transcription failed. Please try again.");
        } finally {
          setIsTranscribing(false);
        }
      };
    } catch (err) {
      setError("Failed to read file.");
      setIsTranscribing(false);
    }
  };

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
    };

    const handleEnded = () => {
      setIsPlaying(false);
      if (isRecording) stopRecording();
    };

    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("ended", handleEnded);
    return () => {
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("ended", handleEnded);
    };
  }, [isRecording]);

  // Video Rendering Logic
  const renderToCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas || !result) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clear
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Filter words centered around current time
    const currentWords = result.words.filter(
      (w) => currentTime >= w.start - 0.5 && currentTime <= w.end + 2
    );

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Draw main text
    let activeWord = result.words.find(w => currentTime >= w.start && currentTime <= w.end);
    
    // Find a window of words for display
    const windowSize = 5;
    const activeIndex = result.words.findIndex(w => currentTime >= w.start && currentTime <= w.end);
    let startIdx = 0;
    if (activeIndex !== -1) {
        startIdx = Math.max(0, activeIndex - Math.floor(windowSize / 2));
    } else {
        // Find nearest next word
        const nextIdx = result.words.findIndex(w => w.start > currentTime);
        if (nextIdx !== -1) {
            startIdx = Math.max(0, nextIdx - Math.floor(windowSize / 2));
        } else {
            startIdx = Math.max(0, result.words.length - windowSize);
        }
    }
    
    const displayWords = result.words.slice(startIdx, startIdx + windowSize);

    // Typography
    ctx.font = "italic 500 48px 'Space Grotesk'";
    
    const x = canvas.width / 2;
    const y = canvas.height / 2;
    
    // Render highlighted phrase
    const text = displayWords.map(w => w.word).join(" ");
    
    displayWords.forEach((w, i) => {
        const isActive = currentTime >= w.start && currentTime <= w.end;
        ctx.fillStyle = isActive ? "#FFFFFF" : "rgba(255, 255, 255, 0.2)";
        // For simple canvas centering we just show one word or small phrase
    });

    // Actually just draw the most relevant word big
    if (activeWord) {
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "italic 600 82px 'Space Grotesk'";
        ctx.fillText(activeWord.word, x, y);
    } else {
        const nextWord = result.words.find(w => w.start > currentTime);
        if (nextWord) {
            ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
            ctx.font = "italic 500 82px 'Space Grotesk'";
            ctx.fillText(nextWord.word, x, y);
        }
    }

    // Progress bar
    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.fillRect(0, canvas.height - 4, canvas.width, 4);
    const progress = currentTime / (audioRef.current?.duration || 1);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, canvas.height - 4, canvas.width * progress, 4);

    if (isPlaying || isRecording) {
      requestAnimationFrame(renderToCanvas);
    }
  };

  useEffect(() => {
    if (isPlaying || isRecording) {
      requestAnimationFrame(renderToCanvas);
    }
  }, [isPlaying, isRecording]);

  const startRecording = () => {
    const canvas = canvasRef.current;
    if (!canvas || !audioUrl || !audioRef.current) return;

    chunksRef.current = [];
    const canvasStream = canvas.captureStream(60); // 60fps
    
    try {
        const audioContext = new AudioContext();
        const source = audioContext.createMediaElementSource(audioRef.current);
        const destination = audioContext.createMediaStreamDestination();
        source.connect(destination);
        source.connect(audioContext.destination);

        const mixedStream = new MediaStream([
            ...canvasStream.getVideoTracks(),
            ...destination.stream.getAudioTracks()
        ]);

        const mr = new MediaRecorder(mixedStream, { 
            mimeType: "video/webm;codecs=vp9,opus",
            videoBitsPerSecond: 5000000 // 5Mbps for high quality
        });

        mr.ondataavailable = (e) => {
            if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        mr.onstop = () => {
            const blob = new Blob(chunksRef.current, { type: "video/webm" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `naval-echo-${Date.now()}.webm`;
            a.click();
            audioContext.close();
        };

        mediaRecorderRef.current = mr;
        mr.start();
        setIsRecording(true);
        
        audioRef.current.currentTime = 0;
        audioRef.current.play();
        setIsPlaying(true);
    } catch (err) {
        console.error("Recording failed", err);
        setError("Your browser might not support direct recording. Try Chrome or Firefox.");
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  return (
    <div className="h-screen w-full bg-[#0A0A0B] text-white font-sans overflow-hidden relative flex bg-blur-gradient">
      {/* Background Decor */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-900/10 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-900/10 rounded-full blur-[120px]"></div>
      </div>

      <aside className="w-72 h-full border-r border-white/10 bg-white/5 backdrop-blur-xl z-20 flex flex-col">
        <div className="p-6 border-b border-white/10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-white rounded flex items-center justify-center">
              <Zap className="w-5 h-5 text-black" />
            </div>
            <h1 className="font-bold text-xl tracking-tight font-display">EchoNav</h1>
          </div>
        </div>
        
        <nav className="flex-1 p-4 space-y-6 overflow-y-auto">
          <div>
            <label className="text-[10px] uppercase tracking-widest text-white/40 font-semibold px-2 mb-2 block">Library</label>
            <div className="space-y-1">
              <div className={cn(
                "px-3 py-2 rounded-lg text-sm font-medium border transition-all cursor-pointer",
                audioFile ? "bg-white/10 border-white/10 text-white" : "border-transparent text-white/40"
              )}>
                {audioFile ? audioFile.name : "No project active"}
              </div>
            </div>
          </div>

          {!result && audioFile && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="px-2">
               <button
                  onClick={processAudio}
                  disabled={isTranscribing}
                  className={cn(
                    "w-full px-4 py-3 bg-blue-600 hover:bg-blue-500 rounded-xl text-center text-sm font-bold shadow-lg shadow-blue-900/20 transition-all flex items-center justify-center gap-3",
                    isTranscribing && "opacity-50 cursor-not-allowed"
                  )}
                >
                  {isTranscribing ? (
                    <RefreshCcw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Zap className="w-4 h-4 fill-current" />
                  )}
                  {isTranscribing ? "Transcribing..." : "Generate Podcast"}
                </button>
            </motion.div>
          )}

          {result && (
            <div className="space-y-6">
              <div>
                <label className="text-[10px] uppercase tracking-widest text-white/40 font-semibold px-2 mb-2 block">Settings</label>
                <div className="space-y-3 px-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-white/60">Font</span>
                    <span className="font-mono text-white/40">Space Grotesk</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-white/60">Style</span>
                    <span className="font-mono text-white/40">Minimalist</span>
                  </div>
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase tracking-widest text-white/40 font-semibold px-2 mb-2 block">Transcript Preview</label>
                <div className="max-h-48 overflow-y-auto px-2 text-xs leading-relaxed text-white/30 font-mono">
                   {result.words.map((w, i) => (
                    <span 
                      key={i} 
                      className={cn(
                        "hover:text-white/60 transition-colors cursor-pointer",
                        currentTime >= w.start && currentTime <= w.end && "text-white"
                      )}
                      onClick={() => {
                        if (audioRef.current) {
                          audioRef.current.currentTime = w.start;
                          if (!isPlaying) togglePlay();
                        }
                      }}
                    >
                      {w.word}{" "}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-white/10">
          {result && (
            <button 
              onClick={isRecording ? stopRecording : startRecording}
              className={cn(
                "w-full py-3 rounded-xl text-center text-sm font-bold shadow-lg transition-all flex items-center justify-center gap-2",
                isRecording 
                  ? "bg-red-500 hover:bg-red-400 text-white animate-pulse" 
                  : "bg-blue-600 hover:bg-blue-500 text-white shadow-blue-900/20"
              )}
            >
              <Download size={18} />
              {isRecording ? "Capturing..." : "Export MP4"}
            </button>
          )}
          {!result && (
             <label className="w-full cursor-pointer group">
                <div className="w-full px-4 py-3 border border-white/10 hover:bg-white/5 rounded-xl text-center text-sm font-medium transition-all flex items-center justify-center gap-2">
                  <Upload size={18} className="text-white/40" />
                  <span>Select Audio</span>
                </div>
                <input type="file" className="hidden" accept="audio/*" onChange={handleFileUpload} />
              </label>
          )}
        </div>
      </aside>

      <main className="flex-1 h-full z-10 flex flex-col overflow-hidden">
        <header className="h-16 border-b border-white/10 flex items-center justify-between px-8 bg-white/5 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="text-[10px] uppercase tracking-widest font-bold bg-white/10 px-2 py-1 rounded text-white/60">
              {result ? "Editor" : "Workspace"}
            </div>
            <h2 className="text-sm font-medium opacity-80 truncate max-w-[300px]">
              {audioFile ? audioFile.name : "Welcome back, Creator"}
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-8 h-8 rounded-full border border-white/20 bg-gradient-to-br from-blue-500/20 to-purple-500/20" />
          </div>
        </header>

        <div className="flex-1 flex items-center justify-center p-8 bg-black/20 overflow-hidden">
          {!result ? (
            <div className="text-center space-y-6">
              <div className="w-24 h-24 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-8 shadow-2xl backdrop-blur-2xl">
                 <Mic size={32} className="text-white/30" />
              </div>
              <h2 className="text-4xl font-display font-bold tracking-tight">Audio to Insight</h2>
              <p className="text-white/40 text-sm max-w-sm mx-auto font-medium">Use AI to generate professional minimalist clips. Support up to 50MB (Best under 20MB). Keep it short, keep it direct.</p>
              
              {!audioFile && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="pt-8"
                >
                  <label className="cursor-pointer group inline-block">
                    <div className="px-10 py-4 bg-white text-black font-bold rounded-full transition-all hover:scale-105 active:scale-95 flex items-center gap-3">
                      <Upload size={20} />
                      <span>Explore Library</span>
                    </div>
                    <input type="file" className="hidden" accept="audio/*" onChange={handleFileUpload} />
                  </label>
                </motion.div>
              )}
            </div>
          ) : (
            <div className="aspect-square w-full max-w-[540px] bg-black border border-white/20 shadow-[0_0_100px_rgba(0,0,0,0.5)] relative overflow-hidden flex items-center justify-center transition-all">
              <canvas 
                ref={canvasRef} 
                width={720} 
                height={720} 
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </div>

        {result && (
          <footer className="h-48 border-t border-white/10 bg-black/40 backdrop-blur-xl p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <div className="flex gap-12">
                <div className="text-left">
                  <div className="text-[10px] text-white/40 uppercase tracking-widest font-bold mb-1">Timeline</div>
                  <div className="font-mono text-xl tabular-nums">
                    {Math.floor(currentTime / 60).toString().padStart(2, '0')}:
                    {Math.floor(currentTime % 60).toString().padStart(2, '0')} / 
                    {Math.floor((audioRef.current?.duration || 0) / 60).toString().padStart(2, '0')}:
                    {Math.floor((audioRef.current?.duration || 0) % 60).toString().padStart(2, '0')}
                  </div>
                </div>
                <div className="text-left">
                  <div className="text-[10px] text-white/40 uppercase tracking-widest font-bold mb-1">Word Count</div>
                  <div className="font-mono text-xl tabular-nums">{result.words.length}</div>
                </div>
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => { if (audioRef.current) audioRef.current.currentTime -= 5; }}
                  className="w-12 h-12 rounded-full border border-white/10 bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors"
                >
                  <RefreshCcw size={18} className="rotate-180" />
                </button>
                <button 
                  onClick={togglePlay}
                  className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
                >
                  {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
                </button>
                <button 
                  onClick={() => { if (audioRef.current) audioRef.current.currentTime += 5; }}
                  className="w-12 h-12 rounded-full border border-white/10 bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors"
                >
                  <RefreshCcw size={18} />
                </button>
              </div>
            </div>

            <div className="relative h-12 w-full bg-white/5 rounded-xl overflow-hidden flex items-center group cursor-pointer"
                  onClick={(e) => {
                    if (audioRef.current) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const x = e.clientX - rect.left;
                      const pct = x / rect.width;
                      audioRef.current.currentTime = pct * audioRef.current.duration;
                    }
                  }}>
              {/* Playhead */}
              <div 
                className="absolute top-0 bottom-0 w-0.5 bg-blue-500 z-20 shadow-[0_0_15px_rgba(59,130,246,0.8)]"
                style={{ left: `${(currentTime / (audioRef.current?.duration || 1)) * 100}%` }}
              />
              
              {/* Waveform Visualization (Mock) */}
              <div className="flex items-end gap-[1px] px-4 w-full h-8 opacity-40">
                {Array.from({ length: 60 }).map((_, i) => (
                  <div 
                    key={i} 
                    className="flex-1 bg-white" 
                    style={{ 
                      height: `${10 + Math.random() * 90}%`,
                      opacity: (i / 60) < (currentTime / (audioRef.current?.duration || 1)) ? 1 : 0.3
                    }} 
                  />
                ))}
              </div>
            </div>
          </footer>
        )}
      </main>

      <audio ref={audioRef} src={audioUrl || undefined} className="hidden" />

      {error && (
        <div className="fixed bottom-8 right-8 z-50">
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-3 text-red-400 bg-black/80 backdrop-blur-xl px-6 py-4 rounded-2xl border border-red-500/20 shadow-2xl"
          >
            <AlertCircle size={20} />
            <span className="text-sm font-medium">{error}</span>
            <button onClick={() => setError(null)} className="ml-4 opacity-40 hover:opacity-100">✕</button>
          </motion.div>
        </div>
      )}
    </div>
  );
}

