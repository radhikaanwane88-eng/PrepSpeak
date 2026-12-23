import { TopNav } from "@/components/layout/TopNav";
import { FiveStepPipeline } from "@/components/interview/FiveStepPipeline";

export const dynamic = "force-dynamic";

export default function InterviewPipelinePage() {
  return (
    <div className="min-h-screen">
      <TopNav />
      <main>
        <FiveStepPipeline />
      </main>
    </div>
  );
}
