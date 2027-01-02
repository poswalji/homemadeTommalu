import { NextRequest } from 'next/server';

const api = process.env.NEXT_PUBLIC_API_URL || 'https://tommalubackendservice.vercel.app/api';
const actions = new Set(['login','google','verify-email','reset-password','refresh','logout']);

// First-party session endpoint. Never forward arbitrary cookies or destinations.
export async function POST(req: NextRequest) {
  const action = req.nextUrl.searchParams.get('action') || '';
  if (!actions.has(action) || req.headers.get('origin') !== req.nextUrl.origin ||
      !req.headers.get('content-type')?.startsWith('application/json')) {
    return new Response(null, {status: 403});
  }
  const headers = new Headers({'Content-Type':'application/json'});
  const refresh = req.cookies.get('refreshToken')?.value;
  if (refresh && (action === 'refresh' || action === 'logout')) {
    headers.set('cookie', 'refreshToken=' + encodeURIComponent(refresh));
  }
  const bearer = req.headers.get('authorization');
  if (action === 'logout' && bearer) headers.set('authorization', bearer);
  const upstream = await fetch(api + '/auth/' + action, {
    method:'POST', headers, body: await req.text(), cache:'no-store', redirect:'error'
  });
  const output = new Headers({'Cache-Control':'private, no-store',
    'Content-Type': upstream.headers.get('content-type') || 'application/json'});
  const cookie = upstream.headers.get('set-cookie');
  if (cookie?.startsWith('refreshToken=')) output.set('set-cookie', cookie.replace(/Path=\/(?:;|$)/i,'Path=/api/session;'));
  return new Response(upstream.body, {status:upstream.status, headers:output});
}
