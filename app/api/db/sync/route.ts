import { NextRequest, NextResponse } from 'next/server';
import { DatabaseRepository } from '@/lib/db/repository';
import { checkDatabaseStatus } from '@/lib/db/client';
import { authorizeBusinessAccess } from '@/lib/db/auth-helper';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const businessId = searchParams.get('businessId') || 'shobuj_mart';

    // Security: Validate business access
    const isAuthorized = await authorizeBusinessAccess(req, businessId);
    if (!isAuthorized) {
      return NextResponse.json({ success: false, error: 'Unauthorized access' }, { status: 403 });
    }

    const [business, transactions, invoices, auditEvents, dbStatus] = await Promise.all([
      DatabaseRepository.getBusiness(businessId),
      DatabaseRepository.getTransactions(businessId),
      DatabaseRepository.getInvoices(businessId),
      DatabaseRepository.getAuditEvents(businessId, 25),
      checkDatabaseStatus(),
    ]);

    return NextResponse.json({
      success: true,
      businessId,
      dbStatus,
      data: {
        business,
        transactions,
        invoices,
        auditEvents,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch business records' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, payload, businessId = 'shobuj_mart' } = body;

    // Security: Validate business access
    const isAuthorized = await authorizeBusinessAccess(req, businessId);
    if (!isAuthorized) {
      return NextResponse.json({ success: false, error: 'Unauthorized access' }, { status: 403 });
    }

    if (action === 'add_transaction') {
      const tx = await DatabaseRepository.addTransaction(payload);
      return NextResponse.json({ success: true, transaction: tx });
    }

    if (action === 'add_invoice') {
      const inv = await DatabaseRepository.addInvoice(payload);
      return NextResponse.json({ success: true, invoice: inv });
    }

    if (action === 'upsert_business') {
      const biz = await DatabaseRepository.upsertBusiness(payload);
      return NextResponse.json({ success: true, business: biz });
    }

    if (action === 'reset_preset') {
      await DatabaseRepository.resetBusinessToPreset(businessId);
      return NextResponse.json({ success: true, message: `Business ${businessId} reset to preset` });
    }

    return NextResponse.json(
      { success: false, error: `Unsupported sync action: ${action}` },
      { status: 400 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Sync failed' },
      { status: 400 }
    );
  }
}
