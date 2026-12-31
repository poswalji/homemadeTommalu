import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const path=request.nextUrl.pathname;
  const destination=path==='/admin/delivery'?'/admin/delivery-boys':'/';
  return NextResponse.redirect(new URL(destination,request.url));
}
export const config = { matcher: ['/store-owner/:path*','/admin/delivery'] };
