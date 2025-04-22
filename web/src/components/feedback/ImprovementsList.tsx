import React from 'react';
import { FeedbackPoint, SubscriptionTier } from '../../types/feedback';

interface ImprovementsListProps {
  improvements: FeedbackPoint[];
  subscriptionTier: SubscriptionTier;
}

const ImprovementsList: React.FC<ImprovementsListProps> = ({ 
  improvements, 
  subscriptionTier 
}) => {
  // Determine how many improvements to show based on tier
  const improvementsToShow = () => {
    switch (subscriptionTier) {
      case SubscriptionTier.PREMIUM:
        return improvements;
      case SubscriptionTier.STANDARD:
        return improvements;
      case SubscriptionTier.FREE:
      default:
        // Show only first item for free tier
        return improvements.slice(0, 1);
    }
  };

  const displayedImprovements = improvementsToShow();
  const hiddenCount = improvements.length - displayedImprovements.length;

  return (
    <div className="bg-white rounded-lg shadow-md p-6 mb-6" data-testid="improvements-list">
      <h3 className="text-xl font-semibold text-gray-800 mb-4">Areas for Improvement</h3>
      <div className="space-y-4">
        {displayedImprovements.map((improvement, index) => (
          <div
            key={index}
            className="feedback-card bg-amber-50 border-l-4 border-warning-500 p-4 rounded-md"
            style={{
              opacity: 0,
              animation: 'card-reveal 600ms cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
              animationDelay: `${(index + 1) * 100}ms`
            }}
          >
            <h4 className="text-lg font-medium text-warning-700 mb-1">{improvement.title}</h4>
            <p className="text-gray-700">{improvement.description}</p>
          </div>
        ))}
        
        {/* Show upgrade prompt if there are hidden improvements */}
        {hiddenCount > 0 && (
          <div className="mt-4 p-4 border border-dashed border-gray-300 rounded-lg bg-gray-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-gray-800">
                  {hiddenCount} more improvement {hiddenCount === 1 ? 'area' : 'areas'} available
                </p>
                <p className="text-sm text-gray-600">
                  Upgrade to see all improvement suggestions and detailed action plans
                </p>
              </div>
              <button className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors">
                Upgrade
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ImprovementsList;