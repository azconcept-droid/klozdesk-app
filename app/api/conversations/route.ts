import { NextRequest } from 'next/server';
import { moduleProxy } from '../_lib/module-proxy';

export async function GET(req: NextRequest) {
  return moduleProxy(req, {}, {
    backendPath: '/api/conversations',
    methods: ['GET'],
    queryAllowlist: ['page', 'limit', 'status', 'assignedUserId', 'customerId', 'whatsappAccountId', 'search'],
  });
}
