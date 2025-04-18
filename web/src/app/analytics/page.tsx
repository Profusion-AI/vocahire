import React from 'react';
import AnalyticsWidget from '../../components/ui/AnalyticsWidget';

const AnalyticsPage: React.FC = () => {
  return (
    <div className="p-4 md:p-6 space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">Analytics</h1>

      <AnalyticsWidget />

      {/* Placeholder for other analytics content */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-medium text-gray-900 mb-4">Detailed Breakdown</h2>
        <p className="text-gray-600">More detailed charts and data comparisons would appear here.</p>
      </div>
    </div>
  );
};

export default AnalyticsPage;
