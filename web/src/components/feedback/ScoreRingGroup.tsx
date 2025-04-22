import React from 'react';
import { FeedbackScore } from '../../types/feedback';
import ScoreRing from './ScoreRing';

interface ScoreRingGroupProps {
  overall: FeedbackScore;
  content: FeedbackScore;
  delivery: FeedbackScore;
  confidence: FeedbackScore;
}

const ScoreRingGroup: React.FC<ScoreRingGroupProps> = ({
  overall,
  content,
  delivery,
  confidence,
}) => {
  return (
    <div className="bg-white shadow-md rounded-lg p-6" data-testid="score-ring-group">
      <h3 className="text-xl font-semibold text-gray-800 mb-4">Interview Performance</h3>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        <ScoreRing
          score={overall}
          size="lg"
          title="Overall"
          animationDelay={0}
        />
        <ScoreRing
          score={content}
          size="md"
          title="Content"
          animationDelay={200}
        />
        <ScoreRing
          score={delivery}
          size="md"
          title="Delivery"
          animationDelay={400}
        />
        <ScoreRing
          score={confidence}
          size="md"
          title="Confidence"
          animationDelay={600}
        />
      </div>
    </div>
  );
};

export default ScoreRingGroup;