import { NextRequest, NextResponse } from 'next/server';
import { DatabaseRepository } from '@/lib/db/repository';
import { authorizeBusinessAccess } from '@/lib/db/auth-helper';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const businessId = searchParams.get('businessId') || 'shobuj_mart';
    const limit = parseInt(searchParams.get('limit') || '30', 10);

    // Security: Validate business access
    const isAuthorized = await authorizeBusinessAccess(req, businessId);
    if (!isAuthorized) {
      return NextResponse.json({ success: false, error: 'Unauthorized access' }, { status: 403 });
    }

    const events = await DatabaseRepository.getAuditEvents(businessId, limit);
    return NextResponse.json({ success: true, events });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch audit events' },
      { status: 500 }
    );
  }
}
