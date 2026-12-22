import { AccessToken, EgressClient, EncodedFileOutput, EncodedFileType, S3Upload } from "livekit-server-sdk";
import { env } from "@/lib/env";

export interface IssuedRoomToken {
  mode: "livekit" | "demo";
  token: string;
  serverUrl: string;
  roomName: string;
  identity: string;
  permissions: {
    canPublish: boolean;
    canSubscribe: boolean;
    canPublishData: boolean;
    hidden: boolean;
  };
}

export async function issueLiveKitToken(params: {
  roomName: string;
  identity: string;
  participantName: string;
  role: "candidate" | "recruiter_observer" | "recruiter_participant";
}): Promise<IssuedRoomToken> {
  const isObserver = params.role === "recruiter_observer";
  const permissions = {
    canPublish: !isObserver,
    canSubscribe: true,
    canPublishData: true,
    hidden: isObserver, // Silent live observation
  };

  if (env.livekit.configured) {
    const at = new AccessToken(env.livekit.apiKey, env.livekit.apiSecret, {
      identity: params.identity,
      name: params.participantName,
      ttl: "2h",
      metadata: JSON.stringify({ role: params.role }),
    });
    at.addGrant({
      roomJoin: true,
      room: params.roomName,
      canPublish: permissions.canPublish,
      canSubscribe: permissions.canSubscribe,
      canPublishData: permissions.canPublishData,
      hidden: permissions.hidden,
    });
    const jwt = await at.toJwt();
    return {
      mode: "livekit",
      token: jwt,
      serverUrl: env.livekit.url,
      roomName: params.roomName,
      identity: params.identity,
      permissions,
    };
  }

  // Demo mode token (clearly marked, works offline without LiveKit Cloud keys)
  const demoPayload = Buffer.from(
    JSON.stringify({
      demo: true,
      room: params.roomName,
      identity: params.identity,
      name: params.participantName,
      role: params.role,
      exp: Math.floor(Date.now() / 1000) + 7200,
    }),
    "utf8"
  ).toString("base64url");

  return {
    mode: "demo",
    token: `demo_lk_${demoPayload}`,
    serverUrl: "wss://demo.hiresense.local",
    roomName: params.roomName,
    identity: params.identity,
    permissions,
  };
}

export async function startRoomEgress(roomName: string): Promise<{
  egressId: string;
  storageKey: string;
  mode: "livekit" | "demo";
}> {
  const storageKey = `recordings/${roomName}/${Date.now()}.mp4.enc`;
  if (env.livekit.configured && env.livekit.egress.configured) {
    const httpUrl = env.livekit.url.replace(/^wss:/, "https:").replace(/^ws:/, "http:");
    const client = new EgressClient(httpUrl, env.livekit.apiKey, env.livekit.apiSecret);
    const fileOutput = new EncodedFileOutput({
      fileType: EncodedFileType.MP4,
      filepath: storageKey,
      output: {
        case: "s3",
        value: new S3Upload({
          bucket: env.livekit.egress.bucket,
          region: env.livekit.egress.region,
          accessKey: env.livekit.egress.accessKey,
          secret: env.livekit.egress.secretKey,
        }),
      },
    });
    const info = await client.startRoomCompositeEgress(roomName, { file: fileOutput });
    return { egressId: info.egressId, storageKey, mode: "livekit" };
  }
  return {
    egressId: `demo_egress_${roomName}_${Date.now()}`,
    storageKey,
    mode: "demo",
  };
}

export async function stopRoomEgress(egressId: string): Promise<{ stopped: boolean; mode: "livekit" | "demo" }> {
  if (env.livekit.configured && !egressId.startsWith("demo_egress_")) {
    const httpUrl = env.livekit.url.replace(/^wss:/, "https:").replace(/^ws:/, "http:");
    const client = new EgressClient(httpUrl, env.livekit.apiKey, env.livekit.apiSecret);
    await client.stopEgress(egressId);
    return { stopped: true, mode: "livekit" };
  }
  return { stopped: true, mode: "demo" };
}
