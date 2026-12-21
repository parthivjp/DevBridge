import { describe, expect, it } from "vitest";
import { getServerBaseUrl, serverApiUrl } from "./serverUrl";

describe("server URL helpers", () => {
  it("removes trailing slashes before building API URLs", () => {
    expect(getServerBaseUrl("http://localhost:4000/")).toBe("http://localhost:4000");
    expect(serverApiUrl("/sessions/id/join?invite=token", "http://localhost:4000///"))
      .toBe("http://localhost:4000/api/sessions/id/join?invite=token");
  });
});
