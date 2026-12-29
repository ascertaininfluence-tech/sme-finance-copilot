import type { NextRequest } from 'next/server';

export const PRIMARY_DEMO_WORKSPACE_ID = 'shobuj_mart';

export const SIMULATED_DEMO_WORKSPACE_IDS: ReadonlySet<string> = new Set([
  'shobuj_mart',
  'bhai_bhai_store',
  'nokshi_fashion',
  'dhanmondi_cafe',
]);

export interface WorkspaceDataModeMeta {
  isSimulatedDemo: boolean;
  isPrimaryDemo: boolean;
  badgeLabelEn: string;
  badgeLabelBn: string;
  shortBadgeEn: string;
  shortBadgeBn: string;
  accessScope: 'demo_sandbox' | 'auth_required';
}

export function isSimulatedDemoWorkspace(businessId?: string | null): boolean {
  if (!businessId) return false;
  return SIMULATED_DEMO_WORKSPACE_IDS.has(businessId.trim());
}

/**
 * Provides shared UI indicator metadata so headers, workspace selectors,
 * and status panels consistently mark preset demo workspaces (including shobuj_mart)
 * as "Simulated Demo Data".
 */
export function getWorkspaceDataModeMeta(businessId?: string | null): WorkspaceDataModeMeta {
  const normalized = (businessId || '').trim();
  const isSimulatedDemo = isSimulatedDemoWorkspace(normalized);
  const isPrimaryDemo = normalized === PRIMARY_DEMO_WORKSPACE_ID;

  if (isSimulatedDemo) {
    return {
      isSimulatedDemo: true,
      isPrimaryDemo,
      badgeLabelEn: 'Simulated Demo Data',
      badgeLabelBn: 'সিমুলেটেড ডেমো ডেটা',
      shortBadgeEn: 'Simulated Demo',
      shortBadgeBn: 'ডেমো ডেটা',
      accessScope: isPrimaryDemo ? 'demo_sandbox' : 'auth_required',
    };
  }

  return {
    isSimulatedDemo: false,
    isPrimaryDemo: false,
    badgeLabelEn: 'Custom Business Profile',
    badgeLabelBn: 'কাস্টম ব্যবসা প্রোফাইল',
    shortBadgeEn: 'Custom',
    shortBadgeBn: 'কাস্টম',
    accessScope: 'auth_required',
  };
}

/**
 * Security Helper: Validates business access.
 *
 * NOTE: For production multi-tenant access, integrate with a real Auth provider
 * (Firebase Auth / NextAuth) and verify session membership before granting access.
 * Currently restricts unauthenticated server access strictly to the primary
 * simulated demo workspace (`shobuj_mart`).
 */
export async function authorizeBusinessAccess(_req: NextRequest, businessId: string): Promise<boolean> {
  if (!businessId || businessId.trim() === '') {
    return false;
  }

  // Only the primary simulated demo workspace is accessible without user auth.
  return businessId.trim() === PRIMARY_DEMO_WORKSPACE_ID;
}

export function sanitizeInput(input: string): string {
  // Basic XSS protection: simple stripping of script tags
  return input.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gim, '');
}
