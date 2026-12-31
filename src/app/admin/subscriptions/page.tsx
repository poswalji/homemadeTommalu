'use client';
import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SubscriptionManager } from '@/components/admin/homemade/SubscriptionManager';
import { SubscriberRequests } from '@/components/admin/homemade/SubscriberRequests';
import { ActiveSubscriptions } from '@/components/admin/homemade/ActiveSubscriptions';
import { AddManualSubscriptionModal } from '@/components/admin/subscription/AddManualSubscriptionModal';
import { Plus } from 'lucide-react';

export default function SubscriptionsAdminPage() {
  const [tab, setTab] = useState('requests');
  const [adding, setAdding] = useState(false);
  const [version, bump] = useState(0);
  return (
    <div className="mx-auto max-w-6xl space-y-4 pb-16 text-sm text-stone-900 [overflow-wrap:anywhere]">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-black tracking-tight">Subscriptions</h1>
        <button
          onClick={() => setAdding(true)}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-xl bg-orange-700 px-3 text-sm font-bold text-white hover:bg-orange-800"
        >
          <Plus size={16} />
          Add Subscription
        </button>
      </header>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList
          aria-label="Subscription management"
          className="grid h-auto w-full grid-cols-[1fr_1.2fr_.8fr] rounded-xl bg-stone-200/80 p-1"
        >
          {['Requests', 'Subscribers', 'Plans'].map((label) => (
            <TabsTrigger
              key={label}
              value={label.toLowerCase()}
              className="min-h-11 cursor-pointer rounded-lg px-1 text-xs font-bold text-stone-600 data-[state=active]:bg-white data-[state=active]:text-orange-800 sm:text-sm"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="requests" className="mt-4">
          <SubscriberRequests />
        </TabsContent>
        <TabsContent value="subscribers" className="mt-4">
          <ActiveSubscriptions key={version} />
        </TabsContent>
        <TabsContent value="plans" className="mt-4">
          <SubscriptionManager />
        </TabsContent>
      </Tabs>
      {adding && (
        <AddManualSubscriptionModal
          isOpen
          onClose={() => setAdding(false)}
          onSuccess={() => {
            setTab('subscribers');
            bump((v) => v + 1);
          }}
        />
      )}
    </div>
  );
}
