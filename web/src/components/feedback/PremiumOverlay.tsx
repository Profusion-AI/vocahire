import React from 'react';

interface PremiumOverlayProps {
  title: string;
  description: string;
  isVisible: boolean;
  children: React.ReactNode;
}

const PremiumOverlay: React.FC<PremiumOverlayProps> = ({
  title,
  description,
  isVisible,
  children
}) => {
  // If not visible, just render the children directly
  if (!isVisible) {
    return <>{children}</>;
  }

  return (
    <div className="relative" data-testid="premium-overlay">
      {/* Render the content underneath the overlay */}
      <div className="filter blur-sm pointer-events-none">
        {children}
      </div>
      
      {/* Overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-white/60 to-white/90 flex flex-col items-center justify-center p-6 text-center rounded-lg">
        <div className="bg-white rounded-full p-3 mb-4 shadow-md">
          <svg 
            className="w-8 h-8 text-primary-600" 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24" 
            xmlns="http://www.w3.org/2000/svg"
          >
            <path 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              strokeWidth={2} 
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" 
            />
          </svg>
        </div>
        <h3 className="text-xl font-bold text-gray-900 mb-2">{title}</h3>
        <p className="text-gray-600 mb-6 max-w-sm">{description}</p>
        <button className="bg-primary-600 hover:bg-primary-700 text-white font-medium py-2 px-6 rounded-md transition-colors duration-200 ease-in-out">
          Upgrade Now
        </button>
      </div>
    </div>
  );
};

export default PremiumOverlay;