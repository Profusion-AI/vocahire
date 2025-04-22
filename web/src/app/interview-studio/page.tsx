<<<<<<< HEAD
import React from 'react';
import Button from '@/components/ui/Button'; // Adjust path as needed
import Input from '@/components/ui/Input'; // Adjust path as needed
import Select from '@/components/ui/Select'; // Adjust path as needed
=======
"use client";
import React from 'react';
import Button from '../../components/ui/Button'; // Adjust path as needed
import Input from '../../components/ui/Input'; // Adjust path as needed
import Select from '../../components/ui/Select'; // Adjust path as needed
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

const InterviewStudioPage: React.FC = () => {
  // Example options for select dropdown
  const interviewTypes = [
    { value: 'behavioral', label: 'Behavioral Interview' },
    { value: 'technical', label: 'Technical Interview' },
    { value: 'casestudy', label: 'Case Study' },
  ];

  return (
    <div className="p-4 md:p-6 space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">Interview Studio</h1>

      <div className="bg-white p-6 rounded-lg shadow space-y-4">
        <h2 className="text-lg font-medium text-gray-900 mb-4">Start a New Interview</h2>

        <Select
          label="Select Interview Type"
          options={interviewTypes}
          value={undefined} // Or manage state for selected value
          onChange={(value) => console.log('Selected type:', value)}
          placeholder="Choose an interview format"
        />

        <Input
          label="Job Description (Optional)"
          placeholder="Paste the job description here..."
          as="textarea" // Use the 'as' prop for textarea
        />

        <Button variant="primary" size="lg">
          Start Interview Session
        </Button>
      </div>

      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-lg font-medium text-gray-900 mb-4">Past Interviews</h2>
        {/* Placeholder for list of past interviews */}
        <p className="text-gray-600">Your past interview sessions will appear here.</p>
        {/* Example of other UI components */}
        <div className="mt-4 flex space-x-2">
            <Button variant="secondary" size="sm">View History</Button>
            <Button variant="tertiary" size="sm" isLoading>Loading More...</Button>
        </div>
      </div>
    </div>
  );
};

<<<<<<< HEAD
export default InterviewStudioPage;
=======
export default InterviewStudioPage;
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
