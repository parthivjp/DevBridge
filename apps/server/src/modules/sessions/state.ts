import type { SessionStatus } from "@devbridge/shared";

export function transitionSessionStatus(current: SessionStatus, action: "start" | "end"): SessionStatus {
  if (action === "start") {
    if (current === "scheduled") return "active";
    if (current === "active") return "active";
  }
  if (action === "end") {
    if (current === "scheduled" || current === "active") return "ended";
    if (current === "ended") return "ended";
  }
  return current;
}
