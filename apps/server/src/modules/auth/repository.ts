import type { SupabaseClient } from "@supabase/supabase-js";
import type { Role } from "@devbridge/shared";

export type Profile = {
  id: string;
  role: Role;
  display_name: string;
};

export class AuthRepository {
  constructor(private readonly admin: SupabaseClient) {}

  async getProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await this.admin
      .from("profiles")
      .select("id, role, display_name")
      .eq("id", userId)
      .maybeSingle();
    if (error) throw error;
    return data as Profile | null;
  }

  async setProfileRole(userId: string, role: Role, displayName: string): Promise<void> {
    const { error } = await this.admin
      .from("profiles")
      .update({ role, display_name: displayName })
      .eq("id", userId);
    if (error) throw error;
  }
}
