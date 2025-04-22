import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import type { NextAuthOptions } from "next-auth";
import { prisma } from "../../../lib/prisma";
import bcrypt from "bcryptjs";

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "test@example.com" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials) {
          return null;
        }
        try {
          // Find user by email
          const user = await prisma.user.findUnique({
            where: { email: credentials.email },
          });
          if (!user || !user.hashedPassword) {
            return null;
          }
          // Validate password
          const isValid = await bcrypt.compare(credentials.password, user.hashedPassword);
          if (!isValid) {
            return null;
          }
          // Return user object (omit sensitive fields)
          return {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role || 'user',
          };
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
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
