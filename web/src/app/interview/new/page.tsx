"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import AudioVisualizer from '@/components/AudioVisualizer';

// Interview types with descriptions
const interviewTypes = [
  {
    id: 'general',
    title: 'General Interview',
    description: 'A standard interview covering common questions and scenarios.',
    icon: '👤',
  },
  {
    id: 'technical',
    title: 'Technical Interview',
    description: 'Technical questions specific to engineering and software development roles.',
    icon: '💻',
  },
  {
    id: 'behavioral',
    title: 'Behavioral Interview',
    description: 'Questions about handling past situations and demonstrating soft skills.',
    icon: '🤝',
  },
  {
    id: 'leadership',
    title: 'Leadership Interview',
    description: 'Questions about leadership experience and management style.',
    icon: '👑',
  }
];

export default function NewInterviewPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [selectedType, setSelectedType] = useState<string>('');
  const [jobTitle, setJobTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [isFormValid, setIsFormValid] = useState(false);
  const [formError, setFormError] = useState('');
  const [hasMicAccess, setHasMicAccess] = useState<boolean | null>(null);
  const [isVisualizerActive, setIsVisualizerActive] = useState(false);
  const [isRequestingMic, setIsRequestingMic] = useState(false);
  
  // Check if the user is authenticated
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin?callbackUrl=/interview/new');
    }
  }, [status, router]);
  
  // Check microphone access
  useEffect(() => {
    const checkMicrophoneAccess = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        setHasMicAccess(true);
        setIsVisualizerActive(true);
        
        // Stop all tracks to release the microphone
        stream.getTracks().forEach(track => track.stop());
      } catch (err) {
        console.error('Microphone access error:', err);
        setHasMicAccess(false);
      }
    };
    
    checkMicrophoneAccess();
  }, []);
  
  // Validate form whenever inputs change
  useEffect(() => {
    setIsFormValid(!!selectedType);
    setFormError('');
  }, [selectedType, jobTitle, companyName]);
  
  // Request microphone access
  const requestMicrophoneAccess = async () => {
    setIsRequestingMic(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setHasMicAccess(true);
      setIsVisualizerActive(true);
      
      // Stop all tracks to release the microphone
      stream.getTracks().forEach(track => track.stop());
    } catch (err) {
      console.error('Microphone access denied:', err);
      setHasMicAccess(false);
      setFormError('Microphone access is required for the interview. Please enable it in your browser settings.');
    } finally {
      setIsRequestingMic(false);
    }
  };
  
  // Handle form submission
  const handleStartInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isFormValid) {
      setFormError('Please select an interview type.');
      return;
    }
    
    if (!hasMicAccess) {
      requestMicrophoneAccess();
      return;
    }
    
    try {
      // In a real app, you would create an interview session in the database here
      const interviewData = {
        type: selectedType,
        jobTitle: jobTitle.trim() || 'Not specified',
        company: companyName.trim() || 'Not specified',
        userId: session?.user?.id,
        startTime: new Date().toISOString()
      };
      
      console.log('Starting interview with data:', interviewData);
      
      // For now, we'll just redirect to a hypothetical interview session page
      // In the future, this would redirect to the actual interview with the created session ID
      router.push(`/interview/session?type=${selectedType}`);
    } catch (error) {
      console.error('Error starting interview:', error);
      setFormError('Failed to start the interview. Please try again.');
    }
  };
  
  if (status === 'loading') {
    return (
      <div className="flex min-h-screen justify-center items-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }
  
  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <h1 className="text-3xl font-bold text-center mb-8">Start New Interview</h1>
      
      {formError && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6" role="alert">
          <p className="text-red-700">{formError}</p>
        </div>
      )}
      
      <form onSubmit={handleStartInterview} className="space-y-8">
        {/* Interview Type Selection */}
        <div>
          <h2 className="text-xl font-semibold mb-4">Select Interview Type</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {interviewTypes.map((type) => (
              <div 
                key={type.id}
                onClick={() => setSelectedType(type.id)}
                className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                  selectedType === type.id 
                    ? 'border-blue-500 bg-blue-50' 
                    : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50/50'
                }`}
              >
                <div className="flex items-start space-x-3">
                  <div className="text-3xl">{type.icon}</div>
                  <div>
                    <h3 className="font-medium">{type.title}</h3>
                    <p className="text-sm text-gray-600 mt-1">{type.description}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        
        {/* Optional Job Details */}
        <div>
          <h2 className="text-xl font-semibold mb-4">Job Details (Optional)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="jobTitle" className="block text-sm font-medium text-gray-700 mb-1">
                Job Title
              </label>
              <input
                id="jobTitle"
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Software Engineer"
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label htmlFor="companyName" className="block text-sm font-medium text-gray-700 mb-1">
                Company Name
              </label>
              <input
                id="companyName"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Tech Company Inc."
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>
        
        {/* Microphone Status */}
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0 mt-1">
              <div className={`w-4 h-4 rounded-full ${
                hasMicAccess === true ? 'bg-green-500' : 
                hasMicAccess === false ? 'bg-red-500' : 
                'bg-yellow-500'
              }`}></div>
            </div>
            <div className="flex-grow">
              <div className="flex flex-col">
                <span className="font-medium">
                  {hasMicAccess === true ? 'Microphone Access: Granted' : 
                  hasMicAccess === false ? 'Microphone Access: Denied' : 
                  'Checking microphone access...'}
                </span>
                
                {/* Audio visualizer */}
                {isVisualizerActive && (
                  <div className="mt-3">
                    <AudioVisualizer
                      isActive={isVisualizerActive}
                      width={300}
                      height={50}
                      className="mt-1"
                    />
                    <p className="text-sm text-gray-600 mt-1">
                      Your microphone is working. Speak to see the visualization.
                    </p>
                  </div>
                )}
                
                {hasMicAccess === false && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={requestMicrophoneAccess}
                      disabled={isRequestingMic}
                      className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                    >
                      {isRequestingMic ? 'Requesting access...' : 'Request microphone access'}
                    </button>
                    <p className="text-sm text-gray-600 mt-1">
                      You'll need to grant microphone permissions to proceed with the interview.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        
        {/* Start Interview Button */}
        <div className="flex justify-center">
          <button
            type="submit"
            disabled={!isFormValid || hasMicAccess === false}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-8 rounded-lg text-lg shadow-lg transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            Start Interview
          </button>
        </div>
      </form>
    </div>
  );
}