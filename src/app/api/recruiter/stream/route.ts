import { getSessionFromRequest } from "@/lib/security/auth";
import { liveEventBus, type LiveStreamEvent } from "@/lib/store/events";

export async function GET(req: Request) {
  const session = getSessionFromRequest(req);
  const orgId = session?.orgId ?? "org_hiresense_demo";
  const encoder = new TextEncoder();

  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          // stream closed
        }
      };

      send({ type: "connected", orgId, at: new Date().toISOString() });

      const onEvent = (ev: LiveStreamEvent) => send(ev);
      liveEventBus.on(`org:${orgId}`, onEvent);

      const heartbeat = setInterval(() => {
        send({ type: "heartbeat", at: new Date().toISOString() });
      }, 20000);

      cleanup = () => {
        clearInterval(heartbeat);
        liveEventBus.off(`org:${orgId}`, onEvent);
      };
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
