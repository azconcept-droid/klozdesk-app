import { NextRequest } from 'next/server';
import { moduleProxy } from '../_lib/module-proxy';

export async function GET(req: NextRequest) {
  return moduleProxy(req, {}, {
    backendPath: '/api/tasks',
    methods: ['GET'],
    queryAllowlist: ['page', 'limit', 'status', 'priority', 'customerId', 'conversationId', 'assignedUserId'],
  });
}

export async function POST(req: NextRequest) {
  return moduleProxy(req, {}, { backendPath: '/api/tasks', methods: ['POST'] });
}
