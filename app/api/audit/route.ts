import { NextRequest } from 'next/server';
import { moduleProxy } from '../_lib/module-proxy';

export async function GET(req: NextRequest) {
  return moduleProxy(req, {}, {
    backendPath: '/api/audit',
    methods: ['GET'],
    queryAllowlist: ['page', 'limit', 'entityType', 'entityId', 'actorUserId', 'action', 'fromDate', 'toDate'],
  });
}
