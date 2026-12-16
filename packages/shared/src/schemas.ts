import { z } from "zod";

export const roleSchema = z.enum(["mentor", "student"]);
export const sessionStatusSchema = z.enum(["scheduled", "active", "ended"]);
export const languageSchema = z.enum(["javascript", "typescript", "python", "java", "cpp", "html", "css", "json"]);
export const uuidSchema = z.string().uuid();
export const displayNameSchema = z.string().trim().min(1).max(80).regex(/^[^\x00-\x1F\x7F]*$/);
export const titleSchema = z.string().trim().min(3).max(120).regex(/^[^\x00-\x1F\x7F]*$/);

export const signupSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(12).max(128).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/),
  role: roleSchema,
  displayName: displayNameSchema
}).strict();

export const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128)
}).strict();

export const createSessionSchema = z.object({
  title: titleSchema,
  language: languageSchema,
  studentId: uuidSchema.optional()
}).strict();

export const sessionIdParamsSchema = z.object({ id: uuidSchema }).strict();
export const joinSessionParamsSchema = z.object({ id: uuidSchema }).strict();
export const joinSessionQuerySchema = z.object({ invite: z.string().min(43).max(43).regex(/^[A-Za-z0-9_-]+$/) }).strict();

export const joinSocketSchema = z.object({ sessionId: uuidSchema }).strict();
export const peerReadySchema = z.object({ sessionId: uuidSchema }).strict();
export const mediaStateSchema = z.object({
  sessionId: uuidSchema,
  microphone: z.boolean(),
  camera: z.boolean()
}).strict();

export const chatMessageSchema = z.object({
  sessionId: uuidSchema,
  content: z.string().trim().min(1).max(2000)
}).strict();

export const editorUpdateSchema = z.object({
  sessionId: uuidSchema,
  content: z.string().max(200 * 1024),
  language: languageSchema,
  version: z.number().int().nonnegative(),
  senderId: uuidSchema
}).strict();

const iceCandidateSchema = z.object({
    candidate: z.string().max(2048),
    sdpMid: z.string().max(128).nullable(),
    sdpMLineIndex: z.number().int().nonnegative().max(16).nullable()
}).strict();

export const signalingMessageSchema = z.discriminatedUnion("type", [
  z.object({
    sessionId: uuidSchema,
    type: z.literal("offer"),
    sdp: z.string().min(1).max(64 * 1024)
  }).strict(),
  z.object({
    sessionId: uuidSchema,
    type: z.literal("answer"),
    sdp: z.string().min(1).max(64 * 1024)
  }).strict(),
  z.object({
    sessionId: uuidSchema,
    type: z.literal("ice"),
    candidate: iceCandidateSchema
  }).strict()
]);

export type Role = z.infer<typeof roleSchema>;
export type SessionStatus = z.infer<typeof sessionStatusSchema>;
export type Language = z.infer<typeof languageSchema>;
