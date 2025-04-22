import type { Metadata } from "next";
<<<<<<< HEAD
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
=======
import "./globals.css";
import "./fonts.css";
import AuthProvider from "@/components/AuthProvider";
import MainNavigation from "@/components/navigation/MainNavigation";
import PageTransitionLayout from "@/components/layout/PageTransitionLayout";

// Define CSS variables for our locally hosted Domine font
const domineFont = {
  variable: "--font-domine",
  className: "font-domine",
};
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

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
<<<<<<< HEAD
        className={`${geistSans.variable} ${geistMono.variable} antialiased h-full`}
=======
        className={`${domineFont.className} antialiased h-full`}
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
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
