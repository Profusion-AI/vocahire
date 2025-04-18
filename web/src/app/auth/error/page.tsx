import { Suspense } from "react";
import ErrorInner from "./ErrorInner";

export default function AuthErrorPage() {
  return (
    <Suspense>
      <ErrorInner />
    </Suspense>
  );
}
