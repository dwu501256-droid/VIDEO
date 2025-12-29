import { VideoProject } from "../types";
import JSZip from "jszip";

// URLs for offline dependencies
const LIBS = {
  "react.js": "https://unpkg.com/react@18.2.0/umd/react.production.min.js",
  "react-dom.js": "https://unpkg.com/react-dom@18.2.0/umd/react-dom.production.min.js",
  "babel.js": "https://unpkg.com/@babel/standalone@7.23.5/babel.min.js",
  "lucide.js": "https://unpkg.com/lucide@0.263.1/dist/umd/lucide.min.js",
  "confetti.js": "https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.2/dist/confetti.browser.min.js",
  "tailwind.js": "https://cdn.tailwindcss.com" 
};

// Internal helper to replace file-saver's saveAs to avoid ESM module errors in browser
const saveAs = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const exportToZip = async (project: VideoProject) => {
  const zip = new JSZip();

  // 1. Add Stop Points Data (as requested)
  zip.file("stopPoints.json", JSON.stringify(project.interactions, null, 2));

  // 2. Fetch and Add Video
  try {
    const response = await fetch(project.videoUrl);
    if (!response.ok) throw new Error("Failed to fetch video");
    const videoBlob = await response.blob();
    zip.file("video.mp4", videoBlob);
  } catch (e) {
    throw new Error("Could not download video file. Ensure the video URL is accessible.");
  }

  // 3. Add Data Script (Injects project config into window for offline player access)
  // We point the videoUrl to the local 'video.mp4' file inside the zip
  const projectConfig = { ...project, videoUrl: "video.mp4" };
  zip.file("data.js", `window.projectData = ${JSON.stringify(projectConfig, null, 2)};`);

  // 4. Add Player Code
  zip.file("kidsPlayer.js", PLAYER_CODE);

  // 5. Fetch and Add Offline Libraries
  const libsFolder = zip.folder("libs");
  if (libsFolder) {
    await Promise.all(Object.entries(LIBS).map(async ([filename, url]) => {
        try {
            const res = await fetch(url);
            if(res.ok) {
                const text = await res.text();
                libsFolder.file(filename, text);
            }
        } catch (e) {
            console.warn(`Failed to fetch lib: ${filename}. Export might not be fully offline capable.`);
        }
    }));
  }

  // 6. Generate Index HTML
  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${project.title}</title>
    <!-- Offline Libraries -->
    <script src="libs/tailwind.js"></script>
    <script src="libs/react.js"></script>
    <script src="libs/react-dom.js"></script>
    <script src="libs/babel.js"></script>
    <script src="libs/lucide.js"></script>
    <script src="libs/confetti.js"></script>
    
    <!-- Load Project Data -->
    <script src="data.js"></script>

    <style>
      @import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@300;400;500;600;700&display=swap');
      body { font-family: 'Fredoka', sans-serif; }
      @keyframes bounce-gentle { 0%, 100% { transform: translateY(-5%); } 50% { transform: translateY(0); } }
      .animate-bounce-gentle { animation: bounce-gentle 2s infinite; }
      @keyframes pop { 0% { transform: scale(0.9); } 50% { transform: scale(1.1); } 100% { transform: scale(1); } }
      .animate-pop { animation: pop 0.3s ease-out; }
      @keyframes wave { 0% { transform: rotate(0deg); } 25% { transform: rotate(-5deg); } 75% { transform: rotate(5deg); } 100% { transform: rotate(0deg); } }
      .animate-wave { animation: wave 2s ease-in-out infinite; }
      @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      .animate-spin { animation: spin 3s linear infinite; }
      @keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
      .animate-shake { animation: shake 0.3s ease-in-out; }
      @keyframes blink { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(0.1); } }
      .animate-blink { animation: blink 3s infinite; transform-origin: center; }
      .cursor-crosshair { cursor: crosshair; }
    </style>
</head>
<body class="bg-black text-white overflow-hidden select-none">
    <div id="root"></div>
    <!-- Main Player Logic -->
    <script type="text/babel" src="kidsPlayer.js"></script>
</body>
</html>
  `;
  zip.file("index.html", htmlContent);

  // 7. Generate and Download ZIP
  const content = await zip.generateAsync({ type: "blob" });
  saveAs(content, `${project.title.replace(/\s+/g, '_')}_Interactive.zip`);
};

// --- Embedded Player Source Code for the Export ---
const PLAYER_CODE = `
const { useState, useEffect, useRef, useMemo } = React;

// --- Helper: Render Lucide Icons ---
const Icon = ({ name, size = 24, className = "", ...props }) => {
    const spanRef = useRef(null);
    useEffect(() => {
        if (spanRef.current && window.lucide && window.lucide.icons && window.lucide.icons[name]) {
            const svg = window.lucide.createElement(window.lucide.icons[name]);
            svg.setAttribute('width', size);
            svg.setAttribute('height', size);
            svg.setAttribute('class', className);
            spanRef.current.innerHTML = '';
            spanRef.current.appendChild(svg);
        }
    }, [name, size, className]);
    return <span ref={spanRef} style={{ display: 'inline-flex', verticalAlign: 'middle', ...props.style }} {...props}></span>;
};

// --- Shared Components ---
const Button = ({ children, variant = 'primary', className = '', ...props }) => {
     const baseStyle = "px-6 py-4 rounded-2xl font-bold text-lg transition-all transform active:scale-95 shadow-md flex items-center justify-center gap-2 border-b-4 active:border-b-0 active:translate-y-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";
     const variants = {
        primary: "bg-blue-400 text-white border-blue-600 hover:bg-blue-300",
        secondary: "bg-white text-slate-700 border-slate-200 hover:bg-slate-50",
        accent: "bg-yellow-400 text-yellow-900 border-yellow-600 hover:bg-yellow-300",
        success: "bg-green-400 text-white border-green-600 hover:bg-green-300"
     };
     return <button className={\`\${baseStyle} \${variants[variant]} \${className}\`} {...props}>{children}</button>;
};

const CuteMascot = ({ mood = 'happy', className }) => {
    return (
         <svg viewBox="0 0 100 100" className={\`overflow-visible \${className}\`}>
            <circle cx="50" cy="50" r="45" fill="#FFD93D" opacity="0.2" className="animate-pulse" />
            <circle cx="50" cy="50" r="40" fill="#FFD93D" stroke="#F4C724" strokeWidth="3" />
            <circle cx="20" cy="25" r="12" fill="#FFD93D" stroke="#F4C724" strokeWidth="3" />
            <circle cx="80" cy="25" r="12" fill="#FFD93D" stroke="#F4C724" strokeWidth="3" />
            <ellipse cx="35" cy="45" rx="4" ry="6" fill="#333" className={mood === 'waiting' ? 'animate-blink' : ''} />
            <ellipse cx="65" cy="45" rx="4" ry="6" fill="#333" className={mood === 'waiting' ? 'animate-blink' : ''} />
            <circle cx="25" cy="55" r="5" fill="#FF9A8B" opacity="0.6" />
            <circle cx="75" cy="55" r="5" fill="#FF9A8B" opacity="0.6" />
            {mood === 'happy' && <path d="M 35 60 Q 50 75 65 60" fill="none" stroke="#333" strokeWidth="3" strokeLinecap="round" />}
            {(mood === 'talking' || mood === 'celebrate') && <path d="M 35 60 Q 50 80 65 60" fill="#FF9A8B" stroke="#333" strokeWidth="2" />}
            {mood === 'waiting' && <path d="M 40 65 Q 50 68 60 65" fill="none" stroke="#333" strokeWidth="3" strokeLinecap="round" />}
         </svg>
    );
};

// --- Tracing Data & Component ---
const LETTER_GUIDES = {
  'A': [
     { d: "M 50 20 L 25 85", arrow: { x: 35, y: 50, rotate: -110 }, num: { x: 50, y: 10, n: 1 } },
     { d: "M 50 20 L 75 85", arrow: { x: 65, y: 50, rotate: 110 }, num: { x: 80, y: 10, n: 2 } },
     { d: "M 35 60 L 65 60", arrow: { x: 50, y: 60, rotate: 0 }, num: { x: 25, y: 60, n: 3 } }
  ],
  'B': [
     { d: "M 30 20 L 30 85", arrow: { x: 30, y: 50, rotate: 90 }, num: { x: 30, y: 10, n: 1 } },
     { d: "M 30 20 C 60 20, 60 50, 30 50", arrow: { x: 45, y: 20, rotate: 0 }, num: { x: 40, y: 20, n: 2 } },
     { d: "M 30 50 C 65 50, 65 85, 30 85", arrow: { x: 45, y: 50, rotate: 0 }, num: { x: 40, y: 50, n: 3 } }
  ],
  'C': [
     { d: "M 70 30 C 20 30, 20 80, 70 80", arrow: { x: 40, y: 30, rotate: 180 }, num: { x: 70, y: 20, n: 1 } }
  ],
  'M': [
    { d: "M 25 25 L 25 85", arrow: { x: 25, y: 55, rotate: 90 }, num: { x: 25, y: 15, n: 1 } },
    { d: "M 25 25 L 50 75", arrow: { x: 35, y: 45, rotate: 60 }, num: { x: 35, y: 15, n: 2 } },
    { d: "M 50 75 L 75 25", arrow: { x: 65, y: 45, rotate: -60 }, num: { x: 50, y: 85, n: 3 } },
    { d: "M 75 25 L 75 85", arrow: { x: 75, y: 55, rotate: 90 }, num: { x: 75, y: 15, n: 4 } }
  ],
  'X': [
    { d: "M 25 25 L 75 85", arrow: { x: 35, y: 40, rotate: 45 }, num: { x: 20, y: 20, n: 1 } },
    { d: "M 75 25 L 25 85", arrow: { x: 65, y: 40, rotate: 135 }, num: { x: 80, y: 20, n: 2 } }
  ],
  'Y': [
    { d: "M 25 25 L 50 55", arrow: { x: 35, y: 40, rotate: 45 }, num: { x: 20, y: 20, n: 1 } },
    { d: "M 75 25 L 50 55", arrow: { x: 65, y: 40, rotate: 135 }, num: { x: 80, y: 20, n: 2 } },
    { d: "M 50 55 L 50 85", arrow: { x: 50, y: 70, rotate: 90 }, num: { x: 55, y: 50, n: 3 } }
  ],
  'Z': [
    { d: "M 25 25 L 75 25", arrow: { x: 50, y: 25, rotate: 0 }, num: { x: 20, y: 20, n: 1 } },
    { d: "M 75 25 L 25 85", arrow: { x: 50, y: 55, rotate: 120 }, num: { x: 80, y: 20, n: 2 } },
    { d: "M 25 85 L 75 85", arrow: { x: 50, y: 85, rotate: 0 }, num: { x: 20, y: 80, n: 3 } }
  ]
};

const TracingGuide = ({ letter }) => {
  if (!letter) return null;
  const upperLetter = letter.toUpperCase();
  const strokes = LETTER_GUIDES[upperLetter];

  if (strokes) {
    return (
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none opacity-80 select-none">
        <defs>
          <marker id="arrow" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto" fill="#94A3B8">
            <path d="M0,0 L0,6 L6,3 z" />
          </marker>
        </defs>
        {strokes.map((s, i) => (
          <path key={'bg-'+i} d={s.d} stroke="#E2E8F0" strokeWidth="30" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {strokes.map((s, i) => (
          <path key={'dash-'+i} d={s.d} stroke="#94A3B8" strokeWidth="4" fill="none" strokeDasharray="4,4" strokeLinecap="round" />
        ))}
        {strokes.map((s, i) => s.arrow && (
           <g key={'arrow-'+i} transform={\`translate(\${s.arrow.x}, \${s.arrow.y}) rotate(\${s.arrow.rotate})\`}>
              <path d="M -2 -2 L 2 0 L -2 2" fill="none" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
           </g>
        ))}
        {strokes.map((s, i) => s.num && (
           <g key={'num-'+i} transform={\`translate(\${s.num.x}, \${s.num.y})\`}>
              <circle r="6" fill="#4ADE80" stroke="white" strokeWidth="1" />
              <text y="2" textAnchor="middle" fontSize="8" fill="white" fontWeight="bold" fontFamily="Fredoka">{s.num.n}</text>
           </g>
        ))}
      </svg>
    );
  }

  // Fallback
  return (
    <svg viewBox="-20 -20 140 140" className="absolute inset-0 w-full h-full pointer-events-none opacity-50 select-none">
       <text x="50" y="65" fontSize="85" textAnchor="middle" dominantBaseline="middle" fill="none" stroke="#E2E8F0" strokeWidth="30" strokeLinecap="round" strokeLinejoin="round" fontFamily="Fredoka, sans-serif" fontWeight="bold">{upperLetter}</text>
       <text x="50" y="65" fontSize="85" textAnchor="middle" dominantBaseline="middle" fill="none" stroke="#94A3B8" strokeWidth="4" strokeDasharray="4,4" fontFamily="Fredoka, sans-serif" fontWeight="bold">{upperLetter}</text>
    </svg>
  );
};

// --- Interaction Components ---
const AudioView = ({ question, onPass }) => {
  const [balloonSize, setBalloonSize] = useState(1);
  const [isPopped, setIsPopped] = useState(false);
  const [volume, setVolume] = useState(0);
  const [status, setStatus] = useState("Initializing...");
  const [error, setError] = useState(null);
  
  const audioContextRef = useRef(null);
  const streamRef = useRef(null);
  const animationFrameRef = useRef(0);
  const hasPassedRef = useRef(false);

  useEffect(() => {
    let cleanup = false;
    const startAudio = async () => {
      try {
        setStatus("Requesting Mic...");
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cleanup) { stream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = stream;
        setStatus("Listening...");
        
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        const audioContext = new AudioContextClass();
        audioContextRef.current = audioContext;
        if (audioContext.state === 'suspended') await audioContext.resume();
        
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 2048;
        const source = audioContext.createMediaStreamSource(stream);
        source.connect(analyser);
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        const detectLoop = () => {
          if (hasPassedRef.current || cleanup) return;
          analyser.getByteTimeDomainData(dataArray);
          let sum = 0;
          for (let i = 0; i < bufferLength; i++) {
            const x = (dataArray[i] - 128) / 128.0;
            sum += x * x;
          }
          const rms = Math.sqrt(sum / bufferLength);
          const amplifiedVolume = Math.min(rms * 5, 1);
          setVolume(amplifiedVolume);

          if (rms > 0.02) { 
            handlePass();
            return; 
          }
          setBalloonSize(prev => {
             const target = 1 + (amplifiedVolume * 15); 
             return prev + (target - prev) * 0.1;
          });
          animationFrameRef.current = requestAnimationFrame(detectLoop);
        };
        detectLoop();
      } catch (err) {
        console.error("Audio Error:", err);
        setError("Microphone blocked or not found.");
        setStatus("Error");
      }
    };
    startAudio();
    return () => {
      cleanup = true;
      if (streamRef.current) streamRef.current.getTracks().forEach(track => track.stop());
      if (audioContextRef.current) audioContextRef.current.close();
      cancelAnimationFrame(animationFrameRef.current);
    };
  }, []);

  const handlePass = () => {
    if (hasPassedRef.current) return;
    hasPassedRef.current = true;
    setIsPopped(true);
    setBalloonSize(15); 
    setStatus("Great Job!");
    setTimeout(onPass, 1500);
  };

  return (
    <div className="flex flex-col items-center justify-center w-full h-full relative">
      <div className="absolute top-0 left-0 animate-bounce-gentle z-10">
        <CuteMascot mood={volume > 0.1 ? 'talking' : 'waiting'} className="w-24 h-24" />
      </div>
      {error && (
        <div className="absolute top-4 right-4 bg-red-100 text-red-600 px-4 py-2 rounded-xl flex items-center gap-2 shadow-lg z-50">
          <Icon name="AlertCircle" size={20} />
          <span className="text-sm font-bold">{error}</span>
          <button onClick={handlePass} className="ml-2 underline text-xs">Skip</button>
        </div>
      )}
      <div className="flex-1 flex items-center justify-center min-h-[300px]">
        {!isPopped ? (
          <div className="relative transition-transform duration-75 ease-out cursor-pointer group" style={{ transform: \`scale(\${Math.max(1, balloonSize)})\` }} onClick={handlePass}>
            <svg width="100" height="120" viewBox="0 0 100 120" className="drop-shadow-xl overflow-visible">
              <path d="M50 0 C20 0 0 25 0 55 C0 90 40 100 50 120 C60 100 100 90 100 55 C100 25 80 0 50 0 Z" fill="#FF6B6B" className="group-hover:brightness-110 transition"/>
              <path d="M30 20 Q 20 40 25 50" stroke="rgba(255,255,255,0.4)" strokeWidth="4" fill="none" />
              <g className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <circle cx="50" cy="55" r="30" fill="white" opacity="0.2" />
              </g>
            </svg>
            <div className="absolute bottom-[-40px] left-1/2 -translate-x-1/2 w-1 h-32 bg-slate-400/50 -z-10 origin-top animate-wave"></div>
            <div className="absolute -right-24 top-10 bg-white/90 px-3 py-1 rounded-full text-xs font-bold text-slate-600 shadow-sm opacity-0 group-hover:opacity-100 transition whitespace-nowrap pointer-events-none">Tap to Pop!</div>
          </div>
        ) : (
          <div className="relative animate-pop">
             <div className="text-9xl select-none transform hover:scale-110 transition">💥</div>
             <Icon name="Sparkles" className="absolute -top-12 -left-12 text-yellow-400 w-20 h-20 animate-spin" />
          </div>
        )}
      </div>
      <div className="mt-8 text-center z-10 w-full max-w-md bg-white/60 p-6 rounded-3xl backdrop-blur-sm shadow-sm border border-white/50">
         <h3 className="text-3xl font-bold text-slate-700 mb-4 drop-shadow-sm font-fredoka">{question || "Make a sound!"}</h3>
         <div className="bg-slate-100 rounded-full h-12 w-full flex items-center px-2 relative overflow-hidden border-2 border-slate-200 mb-4">
            <div className="absolute left-0 top-0 bottom-0 bg-green-400 transition-all duration-75 ease-linear opacity-50" style={{ width: \`\${Math.min(volume * 100, 100)}%\` }} />
            <div className="relative z-10 flex items-center justify-center w-full gap-2 text-slate-500 font-bold">
               <Icon name="Volume2" className={volume > 0.05 ? "text-slate-800 animate-pulse" : "text-slate-400"} size={24} />
               <span>{status}</span>
            </div>
         </div>
         <div className="flex flex-col items-center gap-2 animate-bounce-gentle">
            <p className="text-lg font-bold text-slate-600">🗣️ Read it loud!</p>
            <p className="text-sm font-bold text-blue-500 flex items-center gap-2 bg-blue-50 px-4 py-2 rounded-full cursor-pointer hover:bg-blue-100 transition" onClick={handlePass}>
               <Icon name="Hand" size={16} /> Then tap the balloon to pop it!
            </p>
         </div>
      </div>
    </div>
  );
};

const DrawingView = ({ question, onPass }) => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const isDrawing = useRef(false);
  const inkMeter = useRef(0);
  const lastPos = useRef(null);
  const [showPass, setShowPass] = useState(false);
  const [brushSize, setBrushSize] = useState(25);

  const targetLetter = useMemo(() => {
    // Case insensitive match for single letter
    const match = question.match(/\\b([a-zA-Z])\\b/);
    return match ? match[1] : null;
  }, [question]);

  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current && canvasRef.current) {
        const { width, height } = containerRef.current.getBoundingClientRect();
        canvasRef.current.width = width;
        canvasRef.current.height = height;
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const getCoords = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;
    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX; clientY = e.touches[0].clientY;
    } else if (e.changedTouches && e.changedTouches.length > 0) {
      clientX = e.changedTouches[0].clientX; clientY = e.changedTouches[0].clientY;
    } else {
      clientX = e.clientX; clientY = e.clientY;
    }
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const startDrawing = (e) => {
    if (!canvasRef.current) return;
    isDrawing.current = true;
    const { x, y } = getCoords(e, canvasRef.current);
    lastPos.current = { x, y };
    const ctx = canvasRef.current.getContext('2d');
    if (ctx) {
      ctx.beginPath(); ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2); ctx.fillStyle = '#60A5FA'; ctx.fill();
    }
  };

  const draw = (e) => {
    if (!isDrawing.current || !canvasRef.current || !lastPos.current) return;
    const { x, y } = getCoords(e, canvasRef.current);
    const ctx = canvasRef.current.getContext('2d');
    if (ctx) {
      ctx.lineWidth = brushSize; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = '#60A5FA'; ctx.shadowBlur = 4; ctx.shadowColor = '#3B82F6';
      ctx.beginPath(); ctx.moveTo(lastPos.current.x, lastPos.current.y); ctx.lineTo(x, y); ctx.stroke();
      const dist = Math.sqrt(Math.pow(x - lastPos.current.x, 2) + Math.pow(y - lastPos.current.y, 2));
      inkMeter.current += dist;
    }
    lastPos.current = { x, y };
  };

  const stopDrawing = () => {
    isDrawing.current = false;
    lastPos.current = null;
    if (inkMeter.current > 300) setShowPass(true);
  };

  const clearCanvas = () => {
     const ctx = canvasRef.current?.getContext('2d');
     if(ctx && canvasRef.current) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
     inkMeter.current = 0;
     setShowPass(false);
  };

  return (
    <div className="flex flex-col items-center w-full h-full">
      <div className="flex items-center gap-4 mb-4 w-full">
         <CuteMascot mood={showPass ? 'happy' : 'waiting'} className="w-16 h-16" />
         <div className="bg-white p-4 rounded-2xl shadow-md border-2 border-slate-100 flex-1">
            <p className="text-slate-600 font-bold text-xl">{question || "Draw something magical!"}</p>
         </div>
      </div>
      <div ref={containerRef} className="relative w-full flex-1 bg-white rounded-3xl border-8 border-sky-200 shadow-inner overflow-hidden cursor-crosshair touch-none">
         <TracingGuide letter={targetLetter} />
         <canvas ref={canvasRef} className="absolute inset-0 w-full h-full touch-none z-10"
            onMouseDown={startDrawing} onMouseUp={stopDrawing} onMouseMove={draw} onMouseLeave={stopDrawing}
            onTouchStart={startDrawing} onTouchEnd={stopDrawing} onTouchMove={draw}
         />
         {!showPass && inkMeter.current === 0 && !targetLetter && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-30">
               <Icon name="Pencil" size={80} className="text-slate-300 animate-bounce-gentle" />
            </div>
         )}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-4 w-full">
         <div className="bg-white px-4 py-2 rounded-full shadow-sm border border-slate-200 flex items-center gap-2">
            <Icon name="Palette" size={20} className="text-slate-400" />
            <input 
              type="range" 
              min="10" 
              max="50" 
              value={brushSize} 
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-24 accent-blue-400 cursor-pointer"
            />
            <div className="rounded-full bg-blue-400 transition-all" style={{ width: brushSize/2, height: brushSize/2 }} />
         </div>
         <Button variant="secondary" onClick={clearCanvas} className="!rounded-full w-14 h-14 !p-0 flex-shrink-0"><Icon name="Eraser" size={24} className="text-red-400" /></Button>
         <Button variant="success" onClick={onPass} className={\`px-8 py-3 !rounded-full text-xl font-bold shadow-lg transition-all duration-300 transform \${showPass ? 'scale-110 animate-bounce-gentle hover:scale-115' : 'opacity-50 grayscale cursor-not-allowed'}\`} disabled={!showPass}>
           I'm Done! <Icon name="Check" size={28} className="ml-2" />
         </Button>
      </div>
    </div>
  );
};

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<Player />);
`;
