"use client"; // This component needs to be a client component

import { SessionProvider } from "next-auth/react";
import React from "react";

interface AuthProviderProps {
  children: React.ReactNode;
  // session?: any; // Optional: If passing initial session data from server component
}

export default function AuthProvider({ children }: AuthProviderProps) {
  // If you pass session={session} from a server component, SessionProvider will skip the initial fetch
  // For simplicity here, we let it fetch on the client.
  return <SessionProvider>{children}</SessionProvider>;
}