"use client";

import React from "react";
import DashboardWidget from "./DashboardWidget";

// Types for analytics data
type AnalyticsData = {
  overallProgress: number;
  strengths: string[];
  areasForImprovement: string[];
  trendData: unknown[];
};

// Example fetch function for analytics data
const fetchAnalyticsData = async (): Promise<AnalyticsData> => {
  // Simulate API call
  await new Promise(resolve => setTimeout(resolve, 1800));
  return {
    overallProgress: 75,
    strengths: ["Clear Communication", "Problem Solving"],
    areasForImprovement: ["STAR Method Application", "Conciseness"],
    trendData: [],
  };
};

// Example content rendering for analytics widget
const renderAnalyticsContent = (data: AnalyticsData, state: string) => {
  if (!data) return null;

  if (state === "collapsed") {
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
      <div className="text-center text-gray-400 text-sm pt-4">
        [Chart visualizations will go here]
      </div>
    </div>
  );
};

const AnalyticsWidget: React.FC = () => (
  <DashboardWidget
    title="Performance Summary"
    widgetId="performance-summary"
    fetchData={fetchAnalyticsData}
    renderContent={renderAnalyticsContent}
    initialState="expanded"
    expandedHeight="400px"
  />
);

export default AnalyticsWidget;
