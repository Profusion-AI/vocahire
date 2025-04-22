"use client";

import React from "react";
import DashboardWidget from "./DashboardWidget";

// Types for dashboard data
type Activity = {
  id: number;
  type: string;
  user: string;
  time: string;
};

type DashboardData = {
  totalInterviews: number;
  averageScore: number;
  recentActivity: Activity[];
};

// Example fetch function (replace with your actual API call)
const fetchExampleData = async (): Promise<DashboardData> => {
  await new Promise(resolve => setTimeout(resolve, 1500));
  return {
    totalInterviews: 125,
    averageScore: 8.2,
    recentActivity: [
      { id: 1, type: "Interview Completed", user: "Alice", time: "2 hours ago" },
      { id: 2, type: "Feedback Received", user: "Bob", time: "5 hours ago" },
    ],
  };
};

// Example content rendering function
const renderExampleContent = (data: DashboardData, state: string) => {
  if (!data) return null;

  if (state === "collapsed") {
    return (
      <div className="p-2 text-xs text-gray-600">
        <p>Total Interviews: {data.totalInterviews}</p>
        <p>Avg Score: {data.averageScore}/10</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-blue-50 p-3 rounded-md text-center">
          <p className="text-sm text-blue-700 font-medium">Total Interviews</p>
          <p className="text-2xl font-bold text-blue-900">{data.totalInterviews}</p>
        </div>
        <div className="bg-green-50 p-3 rounded-md text-center">
          <p className="text-sm text-green-700 font-medium">Average Score</p>
          <p className="text-2xl font-bold text-green-900">{data.averageScore}/10</p>
        </div>
      </div>
      <div>
        <h4 className="text-sm font-medium text-gray-700 mb-1">Recent Activity</h4>
        <ul className="text-xs text-gray-600 space-y-1">
          {data.recentActivity.map((activity: Activity) => (
            <li key={activity.id}>
              {activity.type} by {activity.user} ({activity.time})
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

// Example filter rendering function
const renderExampleFilters = (
  params: Record<string, unknown>,
  onChange: (key: string, value: string) => void
) => (
  <div className="space-y-2 p-2">
    <label className="block text-xs font-medium text-gray-600">
      Date Range
      <select
        className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 text-xs py-1"
        value={typeof params.dateRange === "string" ? params.dateRange : "30d"}
        onChange={(e) => onChange("dateRange", e.target.value)}
      >
        <option value="7d">Last 7 days</option>
        <option value="30d">Last 30 days</option>
        <option value="90d">Last 90 days</option>
      </select>
    </label>
  </div>
);

const DashboardWidgetWrapper: React.FC = () => (
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
    <DashboardWidget
      title="Performance Overview"
      widgetId="performance-overview"
      fetchData={fetchExampleData}
      renderContent={renderExampleContent}
      renderFilters={renderExampleFilters}
      initialState="expanded"
      refreshInterval={60000}
    />
    <DashboardWidget
      title="Recent Activity"
      widgetId="recent-activity"
      fetchData={fetchExampleData}
      renderContent={(data, state) => (
        <ul className={`text-xs text-gray-600 space-y-1 ${state === "collapsed" ? "p-2" : ""}`}>
          {data?.recentActivity.slice(0, state === "collapsed" ? 2 : 5).map((activity: Activity) => (
            <li key={activity.id}>
              {activity.type} by {activity.user} ({activity.time})
            </li>
          ))}
        </ul>
      )}
      initialState="collapsed"
    />
  </div>
);

export default DashboardWidgetWrapper;
