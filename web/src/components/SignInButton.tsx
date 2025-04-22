"use client";

import { signIn } from "next-auth/react";
import React from "react";

export default function SignInButton() {
  return (
    <button
      onClick={() => signIn()} // This will redirect to the default NextAuth sign-in page
      className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
    >
      Sign In
    </button>
  );
}