import { NextRequest } from 'next/server';

/**
 * Security Helper: Validates business access.
 * 
 * NOTE: For production, integrate with a real Auth provider (Firebase Auth, NextAuth).
 * Current implementation validates presence of businessId and simulates
 * authorization checks.
 */
export async function authorizeBusinessAccess(req: NextRequest, businessId: string): Promise<boolean> {
  // 1. Basic input validation
  if (!businessId || businessId.trim() === '') {
    return false;
  }

  // 2. Production Auth Integration Point
  // TODO: Verify session/token via JWT/Firebase
  // const user = await getAuthenticatedUser(req);
  // return await checkMembership(user.id, businessId);

  // 3. Demo Fallback: Allow access to Shobuj Mart (demo business)
  // In production, this would strictly require authenticated access.
  return businessId === 'shobuj_mart';
}

export function sanitizeInput(input: string): string {
  // Basic XSS protection: simple stripping of script tags
  return input.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gim, '');
}
