import { NextRequest } from 'next/server';
import { moduleProxy } from '../_lib/module-proxy';

export async function GET(req: NextRequest) {
  return moduleProxy(req, {}, { backendPath: '/api/whatsapp/accounts', methods: ['GET'] });
}

export async function POST(req: NextRequest) {
  return moduleProxy(req, {}, { backendPath: '/api/whatsapp/accounts', methods: ['POST'] });
}
