import React from 'react';
import { FeedbackScore } from '../../types/feedback';

interface ScoreRingProps {
  score: FeedbackScore;
  size?: 'sm' | 'md' | 'lg';
  title?: string;
  animationDelay?: number;
}

const ScoreRing: React.FC<ScoreRingProps> = ({
  score,
  size = 'md',
  title,
  animationDelay = 0,
}) => {
  // Size configurations
  const sizeConfig = {
    sm: {
      ringSize: 'h-16 w-16',
      fontSize: 'text-xl',
      labelSize: 'text-xs',
      strokeWidth: 5,
    },
    md: {
      ringSize: 'h-24 w-24',
      fontSize: 'text-3xl',
      labelSize: 'text-sm',
      strokeWidth: 6,
    },
    lg: {
      ringSize: 'h-32 w-32',
      fontSize: 'text-4xl',
      labelSize: 'text-base',
      strokeWidth: 8,
    },
  };
  
  const config = sizeConfig[size];
  
  // SVG calculations
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score.score / 100) * circumference;
  
  // Color based on score
  const getColor = () => {
    if (score.score >= 80) return 'text-success-500';
    if (score.score >= 60) return 'text-info-500';
    if (score.score >= 40) return 'text-warning-500';
    return 'text-danger-500';
  };
  
  const getRingColor = () => {
    if (score.score >= 80) return 'stroke-success-500';
    if (score.score >= 60) return 'stroke-info-500';
    if (score.score >= 40) return 'stroke-warning-500';
    return 'stroke-danger-500';
  };

  return (
    <div className="flex flex-col items-center" data-testid="score-ring">
      {title && <div className="text-gray-700 font-medium mb-2">{title}</div>}
      
      <div 
        className={`relative ${config.ringSize} flex items-center justify-center`}
        style={{
          opacity: 0,
          animation: 'fade-in 800ms ease forwards',
          animationDelay: `${animationDelay}ms`,
        }}
      >
        {/* Background circle */}
        <svg className="absolute inset-0" viewBox="0 0 100 100">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="#e5e7eb"
            strokeWidth={config.strokeWidth}
          />
        </svg>
        
        {/* Progress circle with animation */}
        <svg 
          className="absolute inset-0 transform -rotate-90" 
          viewBox="0 0 100 100"
        >
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            className={getRingColor()}
            strokeWidth={config.strokeWidth}
            strokeDasharray={circumference}
            strokeLinecap="round"
            style={{
              strokeDashoffset: circumference,
              animation: `progress-ring 1.5s ease-out forwards`,
              animationDelay: `${animationDelay + 200}ms`,
            }}
          />
          <style jsx>{`
            @keyframes progress-ring {
              to {
                stroke-dashoffset: ${strokeDashoffset};
              }
            }
            @keyframes fade-in {
              to {
                opacity: 1;
              }
            }
          `}</style>
        </svg>
        
        {/* Score text */}
        <div className={`flex flex-col items-center justify-center ${getColor()} font-bold ${config.fontSize}`}>
          {score.score}
        </div>
      </div>
      
      {/* Score label */}
      <div 
        className={`mt-2 text-center ${config.labelSize} font-medium text-gray-700`}
        style={{
          opacity: 0,
          animation: 'fade-in 800ms ease forwards',
          animationDelay: `${animationDelay + 400}ms`,
        }}
      >
        {score.label}
      </div>
    </div>
  );
};

export default ScoreRing;