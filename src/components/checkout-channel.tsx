"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { WhatsAppChannel } from "@/components/whatsapp-channel";

function AfterOrder() {
  const params = useSearchParams();
  return params?.get("placed") === "1" ? <WhatsAppChannel placement="order" /> : null;
}

export function CheckoutChannel() {
  return <Suspense fallback={null}><AfterOrder /></Suspense>;
}
