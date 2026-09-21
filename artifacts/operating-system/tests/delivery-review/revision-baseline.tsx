import { useEffect, useState } from "react";
import { EmailOnboardingRevisionHistory } from "@/components/EmailOnboardingRevisionHistory";

// Simulate a parent receiving newer template state while confirmation is open.
export function RevisionBaselineFixture() {
  const [revision, setRevision] = useState(60);
  useEffect(() => {
    const update = () => setRevision(99);
    window.addEventListener("new-template-baseline", update);
    return () => window.removeEventListener("new-template-baseline", update);
  }, []);
  return <>
    <p>Parent baseline: {revision}</p>
    <EmailOnboardingRevisionHistory step="welcome" expectedRevision={revision}
      disabled={false} onConflict={() => false} onRestore={() => {}} />
  </>;
}