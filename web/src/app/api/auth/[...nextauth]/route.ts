import NextAuth from "next-auth";
<<<<<<< HEAD
import CredentialsProvider from "next-auth/providers/credentials";

// Placeholder user data - replace with database lookup in a real app
const users = [
  { id: "1", name: "Test User", email: "test@example.com", password: "password" },
];

import type { NextAuthOptions } from "next-auth";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "test@example.com" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        if (!credentials) {
          return null;
        }

        try {
          // --- IMPORTANT ---
          // This is a basic placeholder authorization.
          // In a real application, you MUST:
          // 1. Validate credentials (e.g., using bcrypt.compare) against your database.
          // 2. Handle errors securely (e.g., invalid credentials, user not found).
          // 3. Avoid logging sensitive information like passwords.
          // --- /IMPORTANT ---

          const user = users.find((u) => u.email === credentials.email);

          if (user && user.password === credentials.password) { // Basic password check (UNSAFE FOR PRODUCTION)
            // Return only non-sensitive user data
            return {
              id: user.id,
              name: user.name,
              email: user.email,
              role: 'user', // Add a role for authorization purposes
            };
          } else {
            console.error("Invalid credentials attempt"); // Avoid logging the email for security
            return null;
          }
        } catch (error) {
          console.error("Authentication error:", error);
          return null;
        }
      },
    }),
    // Add other providers like Google, GitHub, Email here later
  ],
  pages: {
    signIn: '/auth/signin', // Use custom sign-in page
    error: '/auth/error', // Custom error page
  },
  session: {
    // Use JSON Web Tokens for session strategy
    strategy: "jwt",
    // Set session to expire in 24 hours
    maxAge: 24 * 60 * 60, // 24 hours
  },
  callbacks: {
    async jwt({ token, user, account }) {
      // Add user data to JWT token after signin
      if (user) {
        token.id = user.id;
        token.role = user.role;
        // Add timestamps for token tracking
        token.iat = Math.floor(Date.now() / 1000);
        token.exp = Math.floor(Date.now() / 1000) + (24 * 60 * 60); // 24 hours
        
        // If using an OAuth provider, you can add the access token
        if (account?.access_token) {
          token.accessToken = account.access_token;
        }
      }
      return token;
    },
    async session({ session, token }) {
      // Add properties from token to session
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
        
        // Remove sensitive information
        delete (session as any).token;
      }
      return session;
    },
  },
  // JWT configuration
  jwt: {
    // You can define a custom encode/decode functions if needed
    // encode: async ({ secret, token, maxAge }) => {},
    // decode: async ({ secret, token }) => {},
  },
  secret: process.env.NEXTAUTH_SECRET || 'fallback-dev-secret-do-not-use-in-production',
  // Enable debug messages in development
  debug: process.env.NODE_ENV === 'development',
};

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
=======
import { authOptions } from "../auth-options";

// Create the handler using the auth options
const handler = NextAuth(authOptions);

// Export the GET and POST methods
export { handler as GET, handler as POST };
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
