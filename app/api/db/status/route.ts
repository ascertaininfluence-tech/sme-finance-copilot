import { NextResponse } from 'next/server';
import { checkDatabaseStatus } from '@/lib/db/client';

export async function GET() {
  try {
    const status = await checkDatabaseStatus();
    return NextResponse.json(status);
  } catch (error: any) {
    return NextResponse.json(
      {
        isConfigured: false,
        isConnected: false,
        mode: 'demo_fallback',
        provider: 'demo_memory',
        message: `Status check failed: ${error?.message || 'Unknown error'}`,
        lastChecked: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
