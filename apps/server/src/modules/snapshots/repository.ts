import type { SupabaseClient } from "@supabase/supabase-js";
import type { Language } from "@devbridge/shared";

export type SnapshotRecord = {
  id: string;
  session_id: string;
  language: Language;
  content: string;
  updated_by: string;
  created_at: string;
};

export class SnapshotRepository {
  constructor(private readonly admin: SupabaseClient) {}

  async latest(sessionId: string): Promise<SnapshotRecord | null> {
    const { data, error } = await this.admin
      .from("code_snapshots")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data as SnapshotRecord | null;
  }

  async save(input: {
    sessionId: string;
    language: Language;
    content: string;
    updatedBy: string;
  }): Promise<void> {
    const { error } = await this.admin
      .from("code_snapshots")
      .upsert({
        session_id: input.sessionId,
        language: input.language,
        content: input.content,
        updated_by: input.updatedBy,
        created_at: new Date().toISOString()
      }, { onConflict: "session_id" });
    if (error) throw error;
  }
}
