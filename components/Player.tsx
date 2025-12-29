import React, { useState, useRef, useMemo } from 'react';
import { VideoProject, Interaction } from '../types';
import { Play, RotateCcw, X, Star } from 'lucide-react';
import confetti from 'canvas-confetti';
import { AudioView, DrawingView } from './InteractionViews';
import { Button, CuteMascot } from './Shared';

interface PlayerProps {
  project: VideoProject;
  onExit: () => void;
}

export const Player: React.FC<PlayerProps> = ({ project, onExit }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [videoEnded, setVideoEnded] = useState(false);
  const [currentInteraction, setCurrentInteraction] = useState<Interaction | null>(null);
  
  // Quiz Specific State
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [hasPassed, setHasPassed] = useState(false);

  const sortedInteractions = useMemo(() => {
    return [...project.interactions].sort((a, b) => a.timestamp - b.timestamp);
  }, [project.interactions]);

  const [nextInteractionIndex, setNextInteractionIndex] = useState(0);

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) videoRef.current.pause();
      else {
        videoRef.current.play();
        setVideoEnded(false);
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current || currentInteraction) return;

    const currentTime = videoRef.current.currentTime;
    const nextInteraction = sortedInteractions[nextInteractionIndex];

    // Trigger slightly before the timestamp to ensure we catch it smoothly
    if (nextInteraction && currentTime >= nextInteraction.timestamp && currentTime < nextInteraction.timestamp + 1) {
      videoRef.current.pause();
      setIsPlaying(false);
      setCurrentInteraction(nextInteraction);
      setNextInteractionIndex(prev => prev + 1);
    }
  };

  const onInteractionPass = () => {
    setHasPassed(true);
    triggerConfetti();
    playAudioFeedback(true);
    setTimeout(() => {
      closeInteraction();
    }, 2000);
  };

  const handleQuizAnswer = (index: number) => {
    if (hasPassed) return;

    setSelectedOption(index);
    if (currentInteraction && currentInteraction.type === 'QUIZ' && index === currentInteraction.correctIndex) {
      setIsCorrect(true);
      onInteractionPass();
    } else {
      setIsCorrect(false);
      playAudioFeedback(false);
      setTimeout(() => {
        setIsCorrect(null);
        setSelectedOption(null);
      }, 1000);
    }
  };

  const closeInteraction = () => {
    setCurrentInteraction(null);
    setSelectedOption(null);
    setIsCorrect(null);
    setHasPassed(false);
    if (videoRef.current) {
      videoRef.current.play();
      setIsPlaying(true);
    }
  };

  const triggerConfetti = () => {
    confetti({
      particleCount: 150,
      spread: 100,
      origin: { y: 0.6 },
      colors: ['#FFD700', '#FF69B4', '#00BFFF', '#32CD32']
    });
  };

  const playAudioFeedback = (success: boolean) => {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;
    
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    if (success) {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    }
  };

  const onVideoEnded = () => {
    setIsPlaying(false);
    setVideoEnded(true);
    setNextInteractionIndex(0);
  };

  const restartVideo = () => {
     if(videoRef.current) {
        videoRef.current.currentTime = 0;
        setNextInteractionIndex(0);
        setVideoEnded(false);
        videoRef.current.play();
        setIsPlaying(true);
     }
  };

  return (
    <div className="fixed inset-0 bg-black flex items-center justify-center font-fredoka">
      <div className="absolute top-4 left-4 z-50">
        <button onClick={onExit} className="bg-white/20 backdrop-blur-md p-3 rounded-full hover:bg-white/40 transition text-white">
          <X size={24} />
        </button>
      </div>

      <div className="relative w-full h-full max-w-6xl max-h-screen aspect-video bg-black overflow-hidden">
        {project.videoUrl ? (
          <video
            ref={videoRef}
            src={project.videoUrl}
            className="w-full h-full object-contain"
            onTimeUpdate={handleTimeUpdate}
            onEnded={onVideoEnded}
            playsInline
          />
        ) : (
          <div className="text-white text-center">No video loaded.</div>
        )}

        {/* Play Button Overlay */}
        {!isPlaying && !currentInteraction && !videoEnded && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40" onClick={togglePlay}>
            <div className="bg-yellow-400 p-8 rounded-full shadow-[0_10px_0_rgb(161,98,7)] animate-pop hover:scale-110 transition cursor-pointer border-8 border-white">
              <Play size={64} className="text-yellow-900 fill-current ml-2" />
            </div>
          </div>
        )}

        {/* End Screen */}
        {videoEnded && (
           <div className="absolute inset-0 flex flex-col items-center justify-center bg-sky-400 p-8 text-center animate-fade-in">
              <CuteMascot mood="celebrate" className="w-48 h-48 mb-4 animate-bounce-gentle" />
              <h2 className="text-6xl font-extrabold text-white mb-8 drop-shadow-md">You Did It! 🎉</h2>
              <Button onClick={restartVideo} variant="accent" className="text-2xl px-12 py-6 rounded-full shadow-xl">
                 <RotateCcw size={32} /> Play Again
              </Button>
           </div>
        )}

        {/* Interaction Modal - MAXIMIZED FOR DRAWING */}
        {currentInteraction && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-sky-900/80 backdrop-blur-md p-2 z-40 animate-pop">
            <div className="bg-white rounded-[2rem] p-4 w-[98%] h-[98%] shadow-2xl border-b-[12px] border-slate-200 relative overflow-hidden flex flex-col items-center">
               
               {/* Decorative Blobs */}
               <div className="absolute -top-10 -right-10 w-40 h-40 bg-yellow-100 rounded-full opacity-60" />
               <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-blue-100 rounded-full opacity-60" />

               {/* Title / Question */}
               <h2 className="text-2xl md:text-4xl font-bold text-slate-700 text-center mb-2 relative z-10 leading-tight">
                 {currentInteraction.question}
               </h2>

               <div className="w-full flex-1 flex items-center justify-center relative z-10 overflow-hidden">
                 
                 {/* Quiz View */}
                 {currentInteraction.type === 'QUIZ' && currentInteraction.options && (
                   <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-5xl">
                     {currentInteraction.options.map((option, idx) => {
                       let btnClass = "bg-sky-50 border-sky-100 text-slate-700 hover:bg-sky-100 hover:scale-105";
                       let icon = null;
                       
                       if (hasPassed && idx === currentInteraction.correctIndex) {
                          btnClass = "bg-green-400 border-green-500 text-white scale-110 shadow-xl";
                          icon = <Star className="fill-current animate-spin" />;
                       } else if (selectedOption === idx && isCorrect === false) {
                          btnClass = "bg-red-100 border-red-200 text-red-500 animate-shake";
                       }

                       return (
                         <button
                           key={idx}
                           onClick={() => handleQuizAnswer(idx)}
                           className={`
                             h-32 rounded-3xl font-extrabold text-2xl border-b-8 transition-all duration-200 transform
                             flex flex-col items-center justify-center gap-2
                             ${btnClass}
                             ${hasPassed && idx !== currentInteraction.correctIndex ? 'opacity-30 scale-90' : ''}
                           `}
                           disabled={hasPassed}
                         >
                            {option}
                            {icon}
                         </button>
                       );
                     })}
                   </div>
                 )}

                 {/* Audio View */}
                 {currentInteraction.type === 'AUDIO' && (
                   <AudioView question={currentInteraction.question} onPass={onInteractionPass} />
                 )}

                 {/* Drawing View */}
                 {currentInteraction.type === 'DRAWING' && (
                   <DrawingView question={currentInteraction.question} onPass={onInteractionPass} />
                 )}

               </div>
               
               {/* Mascot Helper / Feedback */}
               <div className="h-10 mt-2 flex items-center justify-center">
                  {currentInteraction.type === 'QUIZ' && !hasPassed && isCorrect === null && (
                     <p className="text-slate-400 font-bold flex items-center gap-2">
                       <CuteMascot mood="waiting" className="w-8 h-8" /> Pick one!
                     </p>
                  )}
                  {hasPassed && (
                     <p className="text-green-500 font-extrabold text-2xl animate-bounce flex items-center gap-2">
                       <CuteMascot mood="happy" className="w-10 h-10" /> Awesome!
                     </p>
                  )}
               </div>

            </div>
          </div>
        )}
      </div>
    </div>
  );
};
