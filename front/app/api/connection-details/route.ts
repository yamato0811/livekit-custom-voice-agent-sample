import { NextResponse } from 'next/server';

type ConnectionDetails = {
  serverUrl: string;
  roomName: string;
  participantName: string;
  participantToken: string;
};

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

export const revalidate = 0;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const userId: string = body?.user_id || 'user_001';
    const fortuneTellerId: string = body?.fortune_teller_id || 'teller_001';

    // backendからトークンを取得
    const res = await fetch(`${BACKEND_URL}/livekit/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: userId,
        fortune_teller_id: fortuneTellerId,
      }),
    });

    if (!res.ok) {
      throw new Error('Failed to get token from backend');
    }

    const { token, url } = await res.json();

    const data: ConnectionDetails = {
      serverUrl: url,
      roomName: 'fortune-room',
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
