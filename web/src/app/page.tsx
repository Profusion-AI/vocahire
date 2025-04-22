<<<<<<< HEAD
import Image from "next/image";
=======
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
import { getServerSession } from "next-auth/next";
// Assuming the handler is correctly exported from the route file
// Adjust the import path if your handler setup is different
// import { handler as authOptions } from "./api/auth/[...nextauth]/route"; // Direct import might not work with route handlers easily
import SignInButton from "@/components/SignInButton";
import SignOutButton from "@/components/SignOutButton";
import Dashboard from "@/components/Dashboard"; // Import the Dashboard component

// Make the component async to use await getServerSession
export default async function Home() {
  // Fetch session data on the server
  // Note: getServerSession needs the auth options directly or relies on env vars.
  // Passing the options directly is more explicit but requires exporting them from the route file,
  // which can be tricky with the app router's route handlers.
  // Relying on env vars (NEXTAUTH_URL, NEXTAUTH_SECRET) is often simpler here.
  const session = await getServerSession(); // Pass authOptions if exported and needed

  return (
    <div className="grid grid-rows-[20px_1fr_20px] items-center justify-items-center min-h-screen p-8 pb-20 gap-16 sm:p-20 font-[family-name:var(--font-geist-sans)]">
      <main className="flex flex-col items-center justify-center row-start-2 gap-8">
        <h1 className="text-3xl font-bold">VocaHire Coach</h1>
        {session ? (
          <div className="text-center">
            <p>Welcome back, {session.user?.name || session.user?.email}!</p>
            <p className="mt-4">
              <SignOutButton />
            </p>
            {/* Render the Dashboard component */}
            <Dashboard />
          </div>
        ) : (
          <div className="text-center">
            <p>Please sign in to continue.</p>
            <p className="mt-4">
              <SignInButton />
            </p>
             {/* You can add a link to a registration page here if needed */}
          </div>
        )}
      </main>
      <footer className="row-start-3 flex items-center justify-center text-sm text-gray-500">
        Powered by VocaHire
      </footer>
    </div>
  );
}
