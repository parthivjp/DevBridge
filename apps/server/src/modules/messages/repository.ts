import type { SupabaseClient } from "@supabase/supabase-js";

export type MessageRecord = {
  id: string;
  session_id: string;
  sender_id: string | null;
  type: "user" | "system";
  content: string;
  created_at: string;
};

export class MessageRepository {
  constructor(private readonly admin: SupabaseClient) {}

  async list(sessionId: string): Promise<MessageRecord[]> {
    const { data, error } = await this.admin
      .from("messages")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []) as MessageRecord[];
  }

  async add(input: {
    sessionId: string;
    senderId: string | null;
    type: "user" | "system";
    content: string;
  }): Promise<MessageRecord> {
    const { data, error } = await this.admin
      .from("messages")
      .insert({
        session_id: input.sessionId,
        sender_id: input.senderId,
        type: input.type,
        content: input.content
      })
      .select("*")
      .single();
    if (error) throw error;
    return data as MessageRecord;
  }
}
