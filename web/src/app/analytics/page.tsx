import React from 'react';
<<<<<<< HEAD
import DashboardWidget from '@/components/ui/DashboardWidget'; // Adjust path as needed

// Example fetch function for analytics data
const fetchAnalyticsData = async (filters?: Record<string, any>) => {
  console.log('Fetching analytics data with filters:', filters);
  await new Promise(resolve => setTimeout(resolve, 1800)); // Simulate longer delay
  return {
    overallProgress: 75, // Example percentage
    strengths: ['Clear Communication', 'Problem Solving'],
    areasForImprovement: ['STAR Method Application', 'Conciseness'],
    trendData: [ /* Data for charts */ ],
  };
};

// Example content rendering for analytics widget
const renderAnalyticsContent = (data: any, state: string) => {
  if (!data) return null;

  if (state === 'collapsed') {
    return (
      <div className="p-2 text-xs text-gray-600">
        <p>Overall Progress: {data.overallProgress}%</p>
        <p>Strengths: {data.strengths.length}</p>
        <p>Improvements: {data.areasForImprovement.length}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <h4 className="text-sm font-medium text-gray-700 mb-1">Overall Progress</h4>
        <div className="w-full bg-gray-200 rounded-full h-2.5 dark:bg-gray-700">
          <div className="bg-primary-600 h-2.5 rounded-full" style={{ width: `${data.overallProgress}%` }}></div>
        </div>
         <p className="text-right text-xs text-primary-700 font-semibold">{data.overallProgress}%</p>
      </div>
      <div>
        <h4 className="text-sm font-medium text-gray-700 mb-1">Strengths</h4>
        <ul className="list-disc list-inside text-xs text-green-700 space-y-0.5">
          {data.strengths.map((item: string) => <li key={item}>{item}</li>)}
        </ul>
      </div>
       <div>
        <h4 className="text-sm font-medium text-gray-700 mb-1">Areas for Improvement</h4>
        <ul className="list-disc list-inside text-xs text-yellow-700 space-y-0.5">
          {data.areasForImprovement.map((item: string) => <li key={item}>{item}</li>)}
        </ul>
      </div>
      {/* Placeholder for charts */}
      <div className="text-center text-gray-400 text-sm pt-4">
        [Chart visualizations will go here]
      </div>
    </div>
  );
};

=======
import AnalyticsWidget from '../../components/ui/AnalyticsWidget';
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

const AnalyticsPage: React.FC = () => {
  return (
    <div className="p-4 md:p-6 space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">Analytics</h1>

<<<<<<< HEAD
       <DashboardWidget
            title="Performance Summary"
            widgetId="performance-summary"
            fetchData={fetchAnalyticsData}
            renderContent={renderAnalyticsContent}
            // renderFilters={/* Add filters if needed */}
            initialState="expanded"
            expandedHeight="400px" // Example taller height for analytics
       />
=======
      <AnalyticsWidget />
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

      {/* Placeholder for other analytics content */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-medium text-gray-900 mb-4">Detailed Breakdown</h2>
        <p className="text-gray-600">More detailed charts and data comparisons would appear here.</p>
      </div>
    </div>
  );
};

<<<<<<< HEAD
export default AnalyticsPage;
=======
export default AnalyticsPage;
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
