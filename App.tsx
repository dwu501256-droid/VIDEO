import React, { useState, useEffect } from 'react';
import { VideoProject, AppMode } from './types';
import { Editor } from './components/Editor';
import { Player } from './components/Player';
import { Button, Card, LoadingSpinner } from './components/Shared';
import { PlayCircle, Edit3, Sparkles, Share2, CheckCircle, Download, Link as LinkIcon, X } from 'lucide-react';
import { exportToZip } from './services/exportService';

const INITIAL_PROJECT: VideoProject = {
  id: '1',
  title: 'My First Phonics Lesson',
  videoUrl: '', // Start empty
  interactions: []
};

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.LANDING);
  const [project, setProject] = useState<VideoProject>(INITIAL_PROJECT);
  const [toast, setToast] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Check for shared lesson on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const lessonId = params.get('lesson');
    if (lessonId) {
       setToast("👋 Welcome to the shared lesson!");
       setTimeout(() => setToast(null), 4000);
    }
  }, []);

  const startCreating = () => setMode(AppMode.EDITOR);
  const startPlaying = () => {
    if (project.videoUrl) {
      setMode(AppMode.PLAYER);
    } else {
      alert('Please create or upload a video first in Teacher Mode!');
    }
  };

  const handleShareClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!project.videoUrl) {
      alert('Create a lesson first before sharing!');
      return;
    }
    setShowShareModal(true);
  };

  const handleCopyLink = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('lesson', project.id);
    navigator.clipboard.writeText(url.toString()).then(() => {
      setToast("✨ Link copied to clipboard!");
      setTimeout(() => setToast(null), 3000);
      setShowShareModal(false);
    });
  };

  const handleDownload = async () => {
    setIsExporting(true);
    try {
       await exportToZip(project);
       setToast("📦 Lesson downloaded successfully!");
       setTimeout(() => setToast(null), 3000);
       setShowShareModal(false);
    } catch (e: any) {
       console.error("Export Failed:", e);
       alert(`Export failed: ${e.message || "Unknown error"}`);
    } finally {
       setIsExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-sky-100 text-slate-800 font-sans relative">
      
      {mode === AppMode.LANDING && (
        <div className="container mx-auto px-4 h-screen flex flex-col items-center justify-center">
           <div className="text-center mb-12 animate-fade-in-up">
              <div className="inline-block p-4 bg-yellow-300 rounded-full mb-6 shadow-xl rotate-3">
                 <Sparkles size={48} className="text-yellow-800" />
              </div>
              <h1 className="text-6xl font-extrabold text-blue-600 mb-4 tracking-tight drop-shadow-sm font-fredoka">
                Phonics<span className="text-yellow-500">Fun</span>
              </h1>
              <p className="text-2xl text-slate-600 font-medium max-w-2xl mx-auto">
                Create magical interactive video lessons for kids powered by AI.
              </p>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-4xl">
              {/* Teacher Mode Card */}
              <Card className="hover:scale-105 transition duration-300 cursor-pointer group !border-blue-200 !bg-blue-50">
                 <div onClick={startCreating} className="flex flex-col items-center text-center p-8 h-full">
                    <div className="bg-blue-200 p-6 rounded-full mb-6 group-hover:bg-blue-300 transition">
                       <Edit3 size={48} className="text-blue-700" />
                    </div>
                    <h2 className="text-3xl font-bold text-slate-800 mb-3">Teacher Mode</h2>
                    <p className="text-slate-500 mb-6 flex-1">Create lessons, generate AI videos, and add interactive quizzes.</p>
                    <Button className="w-full">Open Studio</Button>
                 </div>
              </Card>

              {/* Kid Mode Card */}
              <Card className="hover:scale-105 transition duration-300 cursor-pointer group !border-green-200 !bg-green-50 relative overflow-hidden">
                 <div className="flex flex-col items-center text-center p-8 h-full">
                    <div onClick={startPlaying} className="w-full flex flex-col items-center flex-1">
                        <div className="bg-green-200 p-6 rounded-full mb-6 group-hover:bg-green-300 transition shadow-sm">
                           <PlayCircle size={48} className="text-green-700" />
                        </div>
                        <h2 className="text-3xl font-bold text-slate-800 mb-3">Kid Mode</h2>
                        <p className="text-slate-500 mb-6">Play the interactive lesson with a child-friendly interface.</p>
                    </div>
                    
                    <div className="flex gap-3 w-full mt-auto">
                        <Button variant="accent" className="flex-1" onClick={startPlaying} disabled={!project.videoUrl}>
                           {project.videoUrl ? 'Play Now' : 'Create First'}
                        </Button>
                        <Button variant="secondary" className="px-5 bg-white/80 hover:bg-white" onClick={handleShareClick} disabled={!project.videoUrl} title="Share Lesson">
                           <Share2 size={24} className="text-slate-600" />
                        </Button>
                    </div>
                 </div>
              </Card>
           </div>
           
           <p className="mt-12 text-slate-400 text-sm">Powered by Gemini & Veo</p>
        </div>
      )}

      {mode === AppMode.EDITOR && (
        <Editor 
          project={project} 
          onUpdate={setProject} 
          onExit={() => setMode(AppMode.LANDING)} 
        />
      )}

      {mode === AppMode.PLAYER && (
        <Player 
          project={project} 
          onExit={() => setMode(AppMode.LANDING)} 
        />
      )}

      {/* Share Modal */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
           <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl relative border-4 border-white animate-pop">
              <button onClick={() => setShowShareModal(false)} className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100">
                 <X size={24} />
              </button>
              
              <h3 className="text-2xl font-bold text-slate-800 mb-2">Share Lesson</h3>
              <p className="text-slate-500 mb-6">How would you like to share this lesson?</p>
              
              <div className="space-y-4">
                 <button onClick={handleCopyLink} className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-slate-100 hover:border-blue-300 hover:bg-blue-50 transition text-left group">
                    <div className="bg-blue-100 p-3 rounded-full text-blue-600 group-hover:bg-blue-200">
                       <LinkIcon size={24} />
                    </div>
                    <div>
                       <h4 className="font-bold text-slate-700">Copy Link</h4>
                       <p className="text-xs text-slate-400">Best for online sharing</p>
                    </div>
                 </button>

                 <button onClick={handleDownload} disabled={isExporting} className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-slate-100 hover:border-green-300 hover:bg-green-50 transition text-left group disabled:opacity-50">
                    <div className="bg-green-100 p-3 rounded-full text-green-600 group-hover:bg-green-200">
                       {isExporting ? <LoadingSpinner message="Processing..." /> : <Download size={24} />}
                    </div>
                    <div>
                       <h4 className="font-bold text-slate-700">Download Interactive Lesson</h4>
                       <p className="text-xs text-slate-400">Offline ZIP Package</p>
                    </div>
                 </button>
              </div>
              
              <p className="mt-6 text-xs text-center text-slate-400 italic">
                 Extract ZIP and open index.html to play offline.
              </p>
           </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-10 left-1/2 transform -translate-x-1/2 bg-slate-800/90 backdrop-blur text-white px-8 py-4 rounded-full shadow-2xl flex items-center gap-3 animate-pop z-50 border border-slate-700">
          <CheckCircle className="text-green-400" size={24} />
          <span className="font-bold text-lg font-fredoka">{toast}</span>
        </div>
      )}
    </div>
  );
};

export default App;