import type { SupabaseClient } from "@supabase/supabase-js";
import type { Language, SessionStatus } from "@devbridge/shared";

export type SessionRecord = {
  id: string;
  mentor_id: string;
  student_id: string | null;
  title: string;
  language: Language;
  status: SessionStatus;
  invite_token_hash: string;
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
  expires_at: string;
};

export class SessionRepository {
  constructor(private readonly admin: SupabaseClient) {}

  async create(input: {
    mentorId: string;
    title: string;
    language: Language;
    inviteTokenHash: string;
  }): Promise<SessionRecord> {
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await this.admin
      .from("sessions")
      .insert({
        mentor_id: input.mentorId,
        title: input.title,
        language: input.language,
        status: "scheduled",
        invite_token_hash: input.inviteTokenHash,
        expires_at: expiresAt
      })
      .select("*")
      .single();
    if (error) throw error;
    return data as SessionRecord;
  }

  async listForUser(userId: string): Promise<SessionRecord[]> {
    const { data, error } = await this.admin
      .from("sessions")
      .select("*")
      .or(`mentor_id.eq.${userId},student_id.eq.${userId}`)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as SessionRecord[];
  }

  async listExpiredActive(now: string): Promise<SessionRecord[]> {
    const { data, error } = await this.admin
      .from("sessions")
      .select("*")
      .eq("status", "active")
      .lte("expires_at", now);
    if (error) throw error;
    return (data ?? []) as SessionRecord[];
  }

  async findById(sessionId: string): Promise<SessionRecord | null> {
    const { data, error } = await this.admin
      .from("sessions")
      .select("*")
      .eq("id", sessionId)
      .maybeSingle();
    if (error) throw error;
    return data as SessionRecord | null;
  }

  async join(sessionId: string, studentId: string, inviteTokenHash: string): Promise<SessionRecord | null> {
    const { data, error } = await this.admin
      .from("sessions")
      .update({ student_id: studentId })
      .eq("id", sessionId)
      .eq("status", "scheduled")
      .is("student_id", null)
      .eq("invite_token_hash", inviteTokenHash)
      .select("*")
      .maybeSingle();
    if (error) throw error;
    return data as SessionRecord | null;
  }

  async replaceInviteToken(
    sessionId: string,
    mentorId: string,
    inviteTokenHash: string,
    expiresAt: string
  ): Promise<SessionRecord | null> {
    const { data, error } = await this.admin
      .from("sessions")
      .update({ invite_token_hash: inviteTokenHash, expires_at: expiresAt })
      .eq("id", sessionId)
      .eq("mentor_id", mentorId)
      .eq("status", "scheduled")
      .is("student_id", null)
      .select("*")
      .maybeSingle();
    if (error) throw error;
    return data as SessionRecord | null;
  }

  async transition(
    sessionId: string,
    expectedStatus: SessionStatus,
    fields: Partial<SessionRecord>
  ): Promise<SessionRecord | null> {
    const { data, error } = await this.admin
      .from("sessions")
      .update(fields)
      .eq("id", sessionId)
      .eq("status", expectedStatus)
      .select("*")
      .maybeSingle();
    if (error) throw error;
    return data as SessionRecord | null;
  }
}
