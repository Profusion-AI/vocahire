<<<<<<< HEAD
"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

export default function AuthError() {
  const searchParams = useSearchParams();
  const error = searchParams.get('error');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    // Map error codes to user-friendly messages
    const errorMessages: Record<string, string> = {
      'Configuration': 'There is a problem with the server configuration.',
      'AccessDenied': 'You do not have permission to sign in.',
      'Verification': 'The verification link may have expired or already been used.',
      'CredentialsSignin': 'The email or password you entered is incorrect.',
      'OAuthSignin': 'Error in the OAuth sign-in process.',
      'OAuthCallback': 'Error in the OAuth callback process.',
      'OAuthCreateAccount': 'Could not create user account.',
      'EmailCreateAccount': 'Could not create user account.',
      'Callback': 'Error in the authentication callback.',
      'EmailSignin': 'The e-mail could not be sent.',
      'SessionRequired': 'Please sign in to access this page.',
      'Default': 'An unexpected authentication error occurred.'
    };
    
    setErrorMessage(errorMessages[error || ''] || errorMessages.Default);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-gray-50">
      <div className="w-full max-w-md space-y-8 bg-white p-8 rounded-lg shadow-md">
        <div>
          <h2 className="mt-6 text-center text-3xl font-bold tracking-tight text-gray-900">
            Authentication Error
          </h2>
        </div>
        
        <div className="bg-red-50 border-l-4 border-red-500 p-4 my-4" role="alert">
          <p className="text-red-700">{errorMessage}</p>
        </div>
        
        <div className="flex flex-col space-y-4">
          <Link 
            href="/auth/signin"
            className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Try signing in again
          </Link>
          
          <Link 
            href="/"
            className="w-full flex justify-center py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Go to homepage
          </Link>
        </div>
      </div>
    </div>
  );
}
=======
import { Suspense } from "react";
import ErrorInner from "./ErrorInner";

export default function AuthErrorPage() {
  return (
    <Suspense>
      <ErrorInner />
    </Suspense>
  );
}
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
