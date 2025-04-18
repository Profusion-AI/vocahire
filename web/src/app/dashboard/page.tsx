import React from 'react';
import DashboardWidgetWrapper from '../../components/ui/DashboardWidgetWrapper';

const DashboardPage: React.FC = () => {
  return (
    <div className="p-4 md:p-6 space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>

      <DashboardWidgetWrapper />

      {/* Placeholder for other dashboard content */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-medium text-gray-900 mb-4">More Content Area</h2>
        <p className="text-gray-600">This is where other dashboard elements would go.</p>
      </div>
    </div>
  );
};

export default DashboardPage;
