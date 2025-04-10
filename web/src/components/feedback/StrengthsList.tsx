import React from 'react';
import { FeedbackPoint } from '../../types/feedback';

interface StrengthsListProps {
  strengths: FeedbackPoint[];
}

const StrengthsList: React.FC<StrengthsListProps> = ({ strengths }) => {
  return (
    <div className="bg-white rounded-lg shadow-md p-6 mb-6" data-testid="strengths-list">
      <h3 className="text-xl font-semibold text-gray-800 mb-4">Key Strengths</h3>
      <div className="space-y-4">
        {strengths.map((strength, index) => (
          <div
            key={index}
            className="feedback-card bg-green-50 border-l-4 border-success-500 p-4 rounded-md"
            style={{
              opacity: 0,
              animation: 'card-reveal 600ms cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
              animationDelay: `${(index + 1) * 100}ms`
            }}
          >
            <h4 className="text-lg font-medium text-success-700 mb-1">{strength.title}</h4>
            <p className="text-gray-700">{strength.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default StrengthsList;