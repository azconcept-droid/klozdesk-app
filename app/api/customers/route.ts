import { NextRequest } from 'next/server';
import { moduleProxy } from '../_lib/module-proxy';

export async function GET(req: NextRequest) {
  return moduleProxy(req, {}, {
    backendPath: '/api/customers',
    methods: ['GET'],
    queryAllowlist: ['page', 'limit', 'search'],
  });
}
