import { z } from "zod";

const envSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  SUPABASE_JWT_SECRET: z.string().min(20).optional(),
  WEB_ORIGIN: z.string().url(),
  PORT: z.coerce.number().int().positive().default(4000)
}).strict();

export type ServerEnv = z.infer<typeof envSchema>;

export function loadEnv(input: NodeJS.ProcessEnv = process.env): ServerEnv {
  const result = envSchema.safeParse({
    SUPABASE_URL: input.SUPABASE_URL,
    SUPABASE_ANON_KEY: input.SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: input.SUPABASE_SERVICE_ROLE_KEY,
    SUPABASE_JWT_SECRET: input.SUPABASE_JWT_SECRET,
    WEB_ORIGIN: input.WEB_ORIGIN,
    PORT: input.PORT
  });
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join(".") || issue.message);
    throw new Error(`Invalid server environment: ${fields.join(", ")}`);
  }
  return result.data;
}
