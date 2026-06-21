"use server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import { intentForChannel } from "@/lib/slack/router";
import { confirmEvent, processMessage, rejectEvent, undoEvent } from "./engine";

const TOUCH = ["/insights", "/dashboard", "/tasks", "/procurement", "/inventory", "/approvals"];
function revalidateAll() {
  for (const p of TOUCH) revalidatePath(p);
}

/** Simulate a Slack post locally (the "magic" demo without a real Slack app). */
export async function simulateMessage(input: { channel: string; text: string }) {
  const user = await getCurrentUser();
  const result = await processMessage({
    text: input.text,
    channel: input.channel,
    priorIntent: intentForChannel(input.channel),
    userId: user?.id ?? null,
  });
  revalidateAll();
  return result;
}

export async function confirmAiEvent(eventId: string) {
  const user = await getCurrentUser();
  const r = await confirmEvent(eventId, user?.id ?? null);
  revalidateAll();
  return r;
}

export async function rejectAiEvent(eventId: string) {
  await rejectEvent(eventId);
  revalidateAll();
}

export async function undoAiEvent(eventId: string) {
  await undoEvent(eventId);
  revalidateAll();
}
