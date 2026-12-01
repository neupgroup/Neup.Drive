import { NextResponse } from 'next/server';
import { getSignedInAccountInfo } from '@/lib/signed-in-account';

// Returns only the verified account profile attached to the current session.
export async function GET() {
  const profile = await getSignedInAccountInfo();
  if (!profile) {
    return NextResponse.json({ status: false, error: { code: 'not_signed_in', description: 'Sign in to view your profile.' } }, { status: 401 });
  }
  return NextResponse.json({ status: true, result: { profile } });
}
