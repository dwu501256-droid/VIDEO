import React from 'react';

export const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'accent' | 'danger' | 'success' }> = ({ 
  className, 
  variant = 'primary', 
  ...props 
}) => {
  const baseStyle = "px-6 py-4 rounded-2xl font-bold text-lg transition-all transform active:scale-95 shadow-md flex items-center justify-center gap-2 border-b-4 active:border-b-0 active:translate-y-1";
  
  const variants = {
    primary: "bg-blue-400 text-white border-blue-600 hover:bg-blue-300",
    secondary: "bg-white text-slate-700 border-slate-200 hover:bg-slate-50",
    accent: "bg-yellow-400 text-yellow-900 border-yellow-600 hover:bg-yellow-300",
    danger: "bg-red-400 text-white border-red-600 hover:bg-red-300",
    success: "bg-green-400 text-white border-green-600 hover:bg-green-300"
  };

  return (
    <button 
      className={`${baseStyle} ${variants[variant]} ${className}`} 
      {...props} 
    />
  );
};

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div className={`bg-white rounded-3xl shadow-xl p-6 border-4 border-slate-100 ${className}`}>
    {children}
  </div>
);

export const LoadingSpinner: React.FC<{ message?: string }> = ({ message }) => (
  <div className="flex flex-col items-center justify-center p-8 text-slate-500">
    <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-500 rounded-full animate-spin mb-4"></div>
    {message && <p className="font-medium animate-pulse">{message}</p>}
  </div>
);

export const CuteMascot: React.FC<{ mood?: 'happy' | 'talking' | 'waiting' | 'celebrate'; className?: string }> = ({ mood = 'happy', className }) => {
  return (
     <svg viewBox="0 0 100 100" className={`overflow-visible ${className}`}>
        {/* Glow */}
        <circle cx="50" cy="50" r="45" fill="#FFD93D" opacity="0.2" className="animate-pulse" />
        
        {/* Face */}
        <circle cx="50" cy="50" r="40" fill="#FFD93D" stroke="#F4C724" strokeWidth="3" />
        
        {/* Ears */}
        <circle cx="20" cy="25" r="12" fill="#FFD93D" stroke="#F4C724" strokeWidth="3" />
        <circle cx="80" cy="25" r="12" fill="#FFD93D" stroke="#F4C724" strokeWidth="3" />
        
        {/* Eyes */}
        <ellipse cx="35" cy="45" rx="4" ry="6" fill="#333" className={mood === 'waiting' ? 'animate-blink' : ''} />
        <ellipse cx="65" cy="45" rx="4" ry="6" fill="#333" className={mood === 'waiting' ? 'animate-blink' : ''} />
        
        {/* Cheeks */}
        <circle cx="25" cy="55" r="5" fill="#FF9A8B" opacity="0.6" />
        <circle cx="75" cy="55" r="5" fill="#FF9A8B" opacity="0.6" />
        
        {/* Mouth */}
        {mood === 'happy' && <path d="M 35 60 Q 50 75 65 60" fill="none" stroke="#333" strokeWidth="3" strokeLinecap="round" />}
        {(mood === 'talking' || mood === 'celebrate') && <path d="M 35 60 Q 50 80 65 60" fill="#FF9A8B" stroke="#333" strokeWidth="2" />}
        {mood === 'waiting' && <path d="M 40 65 Q 50 68 60 65" fill="none" stroke="#333" strokeWidth="3" strokeLinecap="round" />}
     </svg>
  );
};