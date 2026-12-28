import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/session";
import { config } from "@/lib/config";
import { peekRate } from "@/lib/ratelimit";
import { ChatApp } from "@/components/chat/ChatApp";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Chat — Umbra", robots: { index: false } };

export default async function ChatPage() {
  const user = await getSessionUser();
  if (!user) redirect("/?login=1");
  const remaining = peekRate(`msg:${user.id}`, config.messagesPerHour, 3600_000).remaining;
  return <ChatApp user={user} limit={config.messagesPerHour} remaining={remaining} />;
}
