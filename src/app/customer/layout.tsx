'use client';

import { Header } from '@/components/layout/header';
import { Suspense } from 'react';

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense>
      <div className="min-h-screen flex flex-col bg-[#faf9f6]">
        <Header />
        <div className="flex-1 flex relative">
          {/* Main Content */}
          <main className="min-w-0 flex-1 md:ml-64 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-8 min-h-[calc(100vh-4rem)]">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
              {children}
            </div>
          </main>
        </div>
      </div>
    </Suspense>
  );
}
