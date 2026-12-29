import { NextRequest } from 'next/server';
import { moduleProxy } from '../_lib/module-proxy';

export async function GET(req: NextRequest) {
  return moduleProxy(req, {}, {
    backendPath: '/api/reminders',
    methods: ['GET'],
    queryAllowlist: ['page', 'limit', 'status', 'priority', 'fromDate', 'toDate'],
  });
}

export async function POST(req: NextRequest) {
  return moduleProxy(req, {}, { backendPath: '/api/reminders', methods: ['POST'] });
}
