import { TopNav } from "@/components/layout/TopNav";
import { GsapLanding } from "@/components/landing/GsapLanding";
import { db } from "@/lib/store/db";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const demoMagicToken = db.getDemoMagicToken();
  return (
    <div className="min-h-screen">
      <TopNav />
      <main>
        <GsapLanding demoMagicToken={demoMagicToken} />
      </main>
    </div>
  );
}
