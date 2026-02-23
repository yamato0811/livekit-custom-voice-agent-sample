import { NextResponse } from 'next/server';
import { AccessToken, type VideoGrant } from 'livekit-server-sdk';
import { RoomConfiguration } from '@livekit/protocol';

type ConnectionDetails = {
  serverUrl: string;
  roomName: string;
  participantName: string;
  participantToken: string;
};

const API_KEY = process.env.LIVEKIT_API_KEY;
const API_SECRET = process.env.LIVEKIT_API_SECRET;
const LIVEKIT_URL = process.env.LIVEKIT_URL;
const AGENT_NAME = 'fortune-teller';

function generateRoomName(): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  return `fortune-room-${timestamp}-${random}`;
}

export const revalidate = 0;

export async function POST(req: Request) {
  try {
    if (!LIVEKIT_URL || !API_KEY || !API_SECRET) {
      throw new Error('LiveKit environment variables are not set');
    }

    const body = await req.json();
    const userId: string = body?.user_id || 'user_001';
    const fortuneTellerId: string = body?.fortune_teller_id || 'teller_001';

    // JWTトークンを生成
    const at = new AccessToken(API_KEY, API_SECRET, {
      identity: userId,
      ttl: '15m',
    });

    const roomName = generateRoomName();

    const grant: VideoGrant = {
      room: roomName,
      roomJoin: true,
      canPublish: true,
      canPublishData: true,
      canSubscribe: true,
    };
    at.addGrant(grant);

    // 占い師IDをattributesに設定
    at.attributes = { fortune_teller_id: fortuneTellerId };

    // Agentディスパッチ設定
    at.roomConfig = new RoomConfiguration({
      agents: [{ agentName: AGENT_NAME }],
    });

    const token = await at.toJwt();

    const data: ConnectionDetails = {
      serverUrl: LIVEKIT_URL,
      roomName: roomName,
      participantToken: token,
      participantName: userId,
    };

    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error(error);
    return new NextResponse(error instanceof Error ? error.message : 'Internal Server Error', {
      status: 500,
    });
  }
}
