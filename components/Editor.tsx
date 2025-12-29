import React, { useState, useRef, useEffect } from 'react';
import { VideoProject, Interaction, InteractionType } from '../types';
import { generatePhonicsQuiz, generateEducationalVideo } from '../services/geminiService';
import { Button, Card, LoadingSpinner } from './Shared';
import { Play, Pause, Plus, Wand2, Trash2, Film, Save, ArrowLeft, Mic, Pencil, HelpCircle } from 'lucide-react';

interface EditorProps {
  project: VideoProject;
  onUpdate: (project: VideoProject) => void;
  onExit: () => void;
}

export const Editor: React.FC<EditorProps> = ({ project, onUpdate, onExit }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  
  // Generation States
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [videoPrompt, setVideoPrompt] = useState('');
  
  // Interaction Menu State
  const [showInteractionMenu, setShowInteractionMenu] = useState(false);
  
  const checkKey = async () => {
    if (window.aistudio?.openSelectKey) {
      await window.aistudio.openSelectKey();
    }
  };

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) videoRef.current.pause();
      else videoRef.current.play();
      setIsPlaying(!isPlaying);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
      setDuration(videoRef.current.duration || 0);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = Number(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const addInteraction = (type: InteractionType) => {
    let newInteraction: Interaction = {
      id: Date.now().toString(),
      timestamp: currentTime,
      type: type,
      question: "",
      options: [],
      correctIndex: 0
    };

    if (type === 'QUIZ') {
      newInteraction.question = "What sound is this?";
      newInteraction.options = ["A", "B", "C"];
    } else if (type === 'AUDIO') {
      newInteraction.question = "Say 'Banana'!";
    } else if (type === 'DRAWING') {
      newInteraction.question = "Draw the letter A";
    }

    onUpdate({
      ...project,
      interactions: [...project.interactions, newInteraction].sort((a, b) => a.timestamp - b.timestamp)
    });
    setShowInteractionMenu(false);
  };

  const deleteInteraction = (id: string) => {
    onUpdate({
      ...project,
      interactions: project.interactions.filter(i => i.id !== id)
    });
  };

  const updateInteraction = (id: string, updates: Partial<Interaction>) => {
    onUpdate({
      ...project,
      interactions: project.interactions.map(i => i.id === id ? { ...i, ...updates } : i)
    });
  };

  const handleGenerateVideo = async () => {
    if (!videoPrompt) return;
    setIsGeneratingVideo(true);
    try {
      await checkKey();
      const url = await generateEducationalVideo(videoPrompt);
      onUpdate({ ...project, videoUrl: url });
    } catch (e) {
      alert("Failed to generate video. Ensure you have a valid paid API key selected.");
    } finally {
      setIsGeneratingVideo(false);
    }
  };

  const handleGenerateQuiz = async () => {
    setIsGeneratingQuiz(true);
    try {
      const topic = videoPrompt || "General English Phonics";
      const questions = await generatePhonicsQuiz(topic);
      
      if (videoRef.current && videoRef.current.duration) {
        const interval = videoRef.current.duration / (questions.length + 1);
        const newInteractions = questions.map((q, idx) => ({
          ...q,
          id: Date.now().toString() + idx,
          timestamp: interval * (idx + 1),
          type: 'QUIZ' as InteractionType
        }));
        
        onUpdate({
          ...project,
          interactions: [...project.interactions, ...newInteractions].sort((a, b) => a.timestamp - b.timestamp)
        });
      }
    } catch (e) {
      alert("Failed to generate quiz. Try again.");
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      onUpdate({ ...project, videoUrl: url });
    }
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b px-6 py-4 flex items-center justify-between shadow-sm z-10">
        <div className="flex items-center gap-4">
          <button onClick={onExit} className="p-2 hover:bg-slate-100 rounded-full text-slate-500">
            <ArrowLeft size={24} />
          </button>
          <h1 className="text-xl font-bold text-slate-800">Studio Editor</h1>
        </div>
        <div className="flex gap-2">
           <Button variant="secondary" onClick={() => document.getElementById('file-upload')?.click()}>
              <Film size={18} /> Upload Video
           </Button>
           <input 
              id="file-upload" 
              type="file" 
              accept="video/*" 
              className="hidden" 
              onChange={handleFileUpload} 
            />
           <Button variant="accent" onClick={onExit}>
              <Save size={18} /> Finish Editing
           </Button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Main Workspace */}
        <div className="flex-1 flex flex-col p-6 overflow-y-auto">
          
          {/* Video Preview */}
          <div className="bg-black rounded-3xl overflow-hidden shadow-lg aspect-video relative group">
             {project.videoUrl ? (
                <video
                  ref={videoRef}
                  src={project.videoUrl}
                  className="w-full h-full object-contain"
                  onTimeUpdate={handleTimeUpdate}
                  onClick={togglePlay}
                />
             ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-4">
                   <Film size={48} />
                   <p>No video selected. Upload one or generate with AI!</p>
                </div>
             )}
             
             {project.videoUrl && !isPlaying && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/30 cursor-pointer" onClick={togglePlay}>
                   <div className="bg-white/90 p-6 rounded-full shadow-2xl backdrop-blur-sm hover:scale-105 transition">
                      <Play size={48} className="text-blue-600 fill-current ml-2" />
                   </div>
                </div>
             )}
          </div>

          {/* Controls & Timeline */}
          <div className="mt-6 bg-white rounded-3xl p-6 shadow-sm border border-slate-100 relative">
            <div className="flex items-center gap-4 mb-4">
              <button onClick={togglePlay} className="w-12 h-12 flex items-center justify-center bg-blue-100 text-blue-600 rounded-full hover:bg-blue-200 transition">
                {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
              </button>
              <div className="flex-1 relative">
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  value={currentTime}
                  onChange={handleSeek}
                  className="w-full h-4 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-500"
                />
                {project.interactions.map(i => (
                   <div 
                      key={i.id}
                      className={`absolute top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-white rounded-full shadow-sm pointer-events-none 
                        ${i.type === 'QUIZ' ? 'bg-yellow-400' : i.type === 'AUDIO' ? 'bg-green-400' : 'bg-purple-400'}`}
                      style={{ left: `${(i.timestamp / (duration || 1)) * 100}%` }}
                   />
                ))}
              </div>
              <span className="font-mono text-sm text-slate-500 w-16 text-right">
                {Math.floor(currentTime)}s / {Math.floor(duration)}s
              </span>
            </div>

            <div className="flex gap-4 border-t pt-4 relative">
               <div className="relative">
                  <Button onClick={() => setShowInteractionMenu(!showInteractionMenu)} disabled={!project.videoUrl}>
                     <Plus size={18} /> Add Stop Point
                  </Button>
                  
                  {/* Interaction Type Menu */}
                  {showInteractionMenu && (
                    <div className="absolute bottom-full left-0 mb-2 w-48 bg-white rounded-xl shadow-xl border border-slate-100 overflow-hidden animate-pop z-20">
                      <button onClick={() => addInteraction('QUIZ')} className="w-full text-left px-4 py-3 hover:bg-blue-50 flex items-center gap-2 text-slate-700">
                        <HelpCircle size={16} className="text-yellow-500" /> Quiz Question
                      </button>
                      <button onClick={() => addInteraction('AUDIO')} className="w-full text-left px-4 py-3 hover:bg-blue-50 flex items-center gap-2 text-slate-700">
                        <Mic size={16} className="text-green-500" /> Voice Challenge
                      </button>
                      <button onClick={() => addInteraction('DRAWING')} className="w-full text-left px-4 py-3 hover:bg-blue-50 flex items-center gap-2 text-slate-700">
                        <Pencil size={16} className="text-purple-500" /> Drawing Challenge
                      </button>
                    </div>
                  )}
               </div>

               <Button variant="accent" onClick={handleGenerateQuiz} disabled={!project.videoUrl || isGeneratingQuiz}>
                  <Wand2 size={18} /> {isGeneratingQuiz ? 'Thinking...' : 'AI Auto-Quiz'}
               </Button>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="w-96 bg-white border-l p-6 overflow-y-auto flex flex-col gap-6">
           <div className="bg-gradient-to-br from-indigo-50 to-blue-50 p-4 rounded-2xl border border-blue-100">
              <h3 className="font-bold text-indigo-900 mb-2 flex items-center gap-2">
                 <Wand2 size={16} /> AI Video Creator
              </h3>
              <textarea 
                className="w-full p-3 rounded-xl border border-blue-200 text-sm mb-3 focus:ring-2 focus:ring-indigo-300 outline-none resize-none h-24"
                placeholder="Describe a scene (e.g., 'A happy bear learning the letter B in a forest')"
                value={videoPrompt}
                onChange={(e) => setVideoPrompt(e.target.value)}
              />
              <Button 
                variant="primary" 
                className="w-full text-sm" 
                onClick={handleGenerateVideo}
                disabled={isGeneratingVideo || !videoPrompt}
              >
                {isGeneratingVideo ? <LoadingSpinner /> : 'Generate Video (Veo)'}
              </Button>
           </div>

           {/* Interaction List */}
           <div>
              <h3 className="font-bold text-slate-800 mb-4">Timeline Interactions</h3>
              <div className="space-y-4">
                 {project.interactions.map((interaction, idx) => (
                    <Card key={interaction.id} className="!p-4 border-2 hover:border-blue-200 transition">
                       <div className="flex justify-between items-center mb-3">
                          <div className="flex items-center gap-2">
                             <span className={`p-1.5 rounded-lg text-white 
                                ${interaction.type === 'QUIZ' ? 'bg-yellow-400' : interaction.type === 'AUDIO' ? 'bg-green-400' : 'bg-purple-400'}`}>
                                {interaction.type === 'QUIZ' && <HelpCircle size={14} />}
                                {interaction.type === 'AUDIO' && <Mic size={14} />}
                                {interaction.type === 'DRAWING' && <Pencil size={14} />}
                             </span>
                             <span className="text-xs font-bold text-slate-400">
                                {Math.floor(interaction.timestamp)}s
                             </span>
                          </div>
                          <button onClick={() => deleteInteraction(interaction.id)} className="text-red-400 hover:text-red-500">
                             <Trash2 size={16} />
                          </button>
                       </div>

                       <div className="mb-3">
                          <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Instructions</label>
                          <input 
                            className="w-full font-bold text-slate-700 bg-transparent border-b border-dashed focus:border-blue-400 outline-none py-1"
                            value={interaction.question}
                            onChange={(e) => updateInteraction(interaction.id, { question: e.target.value })}
                            placeholder={interaction.type === 'AUDIO' ? "Say..." : "Question..."}
                          />
                       </div>

                       {interaction.type === 'QUIZ' && interaction.options && (
                         <div className="space-y-2">
                            {interaction.options.map((opt, optIdx) => (
                               <div key={optIdx} className="flex items-center gap-2">
                                  <input 
                                     type="radio" 
                                     checked={interaction.correctIndex === optIdx}
                                     onChange={() => updateInteraction(interaction.id, { correctIndex: optIdx })}
                                     className="accent-green-500"
                                  />
                                  <input 
                                     className="flex-1 text-sm bg-slate-50 px-2 py-1 rounded border border-transparent focus:border-slate-300 outline-none"
                                     value={opt}
                                     onChange={(e) => {
                                        const newOptions = [...interaction.options!];
                                        newOptions[optIdx] = e.target.value;
                                        updateInteraction(interaction.id, { options: newOptions });
                                     }}
                                  />
                               </div>
                            ))}
                         </div>
                       )}
                       
                       {interaction.type === 'AUDIO' && (
                         <p className="text-xs text-slate-500 italic bg-slate-50 p-2 rounded">
                           Pass rule: Child must speak loudly for 1 second.
                         </p>
                       )}
                       {interaction.type === 'DRAWING' && (
                         <p className="text-xs text-slate-500 italic bg-slate-50 p-2 rounded">
                           Pass rule: Child must draw distinct strokes.
                         </p>
                       )}
                    </Card>
                 ))}
              </div>
           </div>
        </div>
      </div>
    </div>
  );
};