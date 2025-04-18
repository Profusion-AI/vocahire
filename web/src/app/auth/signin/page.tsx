import { Suspense } from "react";
import SignInInner from "./SignInInner";

export default function SignInPage() {
  return (
    <Suspense>
      <SignInInner />
    </Suspense>
  );
}
