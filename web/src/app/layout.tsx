import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import AuthProvider from "@/components/AuthProvider"; // Import AuthProvider
import MainNavigation from "@/components/navigation/MainNavigation"; // Import MainNavigation
import PageTransitionLayout from "@/components/layout/PageTransitionLayout"; // Import PageTransitionLayout

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "VocaHire Coach", // Updated title
  description: "Your AI-powered interview coach", // Updated description
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full bg-gray-100">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased h-full`}
      >
        <AuthProvider> {/* AuthProvider wraps everything */}
          <div className="flex h-full">
            <MainNavigation /> {/* Render the navigation */}
            {/* Main content area with padding for the fixed sidebar */}
            <main className="flex flex-1 flex-col overflow-y-auto md:pl-64"> {/* pl-64 for desktop sidebar width */}
              <PageTransitionLayout> {/* Wrap page content with transition layout */}
                {children}
              </PageTransitionLayout>
            </main>
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
