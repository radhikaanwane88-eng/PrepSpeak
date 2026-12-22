import { InterviewRoomClient } from "@/components/interview/InterviewRoomClient";

export const dynamic = "force-dynamic";

export default async function InterviewTokenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <InterviewRoomClient token={decodeURIComponent(token)} />;
}
