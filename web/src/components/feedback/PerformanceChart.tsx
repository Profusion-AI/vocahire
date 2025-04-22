import React from 'react';
import { FeedbackScore } from '../../types/feedback';

interface PerformanceChartProps {
  overall: FeedbackScore;
  content: FeedbackScore;
  delivery: FeedbackScore;
  confidence: FeedbackScore;
  isPremium: boolean;
}

const PerformanceChart: React.FC<PerformanceChartProps> = ({
  overall,
  content,
  delivery,
  confidence,
  isPremium
}) => {
  // Performance metrics to display
  const metrics = [
    { name: 'Overall', score: overall.score, description: overall.description },
    { name: 'Content', score: content.score, description: content.description },
    { name: 'Delivery', score: delivery.score, description: delivery.description },
    { name: 'Confidence', score: confidence.score, description: confidence.description },
  ];

  // Function to determine bar color based on score
  const getBarColor = (score: number) => {
    if (score >= 80) return 'bg-success-500';
    if (score >= 60) return 'bg-info-500';
    if (score >= 40) return 'bg-warning-500';
    return 'bg-danger-500';
  };

  // Blurred for non-premium users
  if (!isPremium) {
    return (
      <div className="bg-white shadow-md rounded-lg p-6 opacity-50 filter blur-sm" data-testid="performance-chart-blurred">
        <h3 className="text-xl font-semibold text-gray-800 mb-6">Performance Metrics</h3>
        <div className="space-y-6">
          {metrics.map((metric, index) => (
            <div key={index} className="mb-4">
              <div className="flex justify-between mb-1">
                <span className="text-base font-medium text-gray-800">{metric.name}</span>
                <span className="text-sm font-medium text-gray-700">{metric.score}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2.5">
                <div
                  className={`${getBarColor(metric.score)} h-2.5 rounded-full`}
                  style={{ width: `${metric.score}%` }}
                ></div>
              </div>
              <p className="mt-2 text-sm text-gray-500">{metric.description}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white shadow-md rounded-lg p-6" data-testid="performance-chart">
      <h3 className="text-xl font-semibold text-gray-800 mb-6">Performance Metrics</h3>
      <div className="space-y-6">
        {metrics.map((metric, index) => (
          <div
            key={index}
            className="mb-4"
            style={{
              opacity: 0,
              animation: 'fade-in 800ms ease forwards',
              animationDelay: `${index * 150}ms`,
            }}
          >
            <div className="flex justify-between mb-1">
              <span className="text-base font-medium text-gray-800">{metric.name}</span>
              <span className="text-sm font-medium text-gray-700">{metric.score}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div
                className={`${getBarColor(metric.score)} h-2.5 rounded-full`}
                style={{ 
                  width: '0%',
                  animation: 'grow-width 1.5s ease-out forwards',
                  animationDelay: `${index * 150 + 150}ms`,
                  animationFillMode: 'forwards'
                }}
                data-target-width={`${metric.score}%`}
              ></div>
            </div>
            <p className="mt-2 text-sm text-gray-500">{metric.description}</p>
          </div>
        ))}
      </div>
      <style jsx>{`
        @keyframes grow-width {
          to {
            width: var(--target-width);
          }
        }
        @keyframes fade-in {
          to {
            opacity: 1;
          }
        }
        [data-target-width] {
          --target-width: attr(data-target-width);
        }
      `}</style>
    </div>
  );
};

export default PerformanceChart;