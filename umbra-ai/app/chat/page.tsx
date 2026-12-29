import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/session";
import { config } from "@/lib/config";
import { messagesUsed } from "@/lib/db";
import { ChatApp } from "@/components/chat/ChatApp";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Chat — Forgotn", robots: { index: false } };

export default async function ChatPage() {
  const user = await getSessionUser();
  if (!user) redirect("/?login=1");
  const remaining = Math.max(0, config.freeMessages - messagesUsed(user.id));
  return <ChatApp user={user} limit={config.freeMessages} remaining={remaining} />;
}
