import { spaResponse } from '../_lib/spa';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  return spaResponse();
}

export async function POST() {
  return spaResponse();
}
