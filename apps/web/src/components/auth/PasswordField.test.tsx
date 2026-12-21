import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PasswordField } from "./PasswordField";

describe("PasswordField", () => {
  it("keeps the password masked by default and toggles visibility accessibly", () => {
    render(
      <PasswordField
        id="password"
        label="Password"
        value="ExamplePass123!"
        onChange={() => undefined}
        autoComplete="current-password"
        placeholder="Enter your password"
      />
    );

    const input = screen.getByLabelText("Password");
    expect(input.getAttribute("type")).toBe("password");

    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(input.getAttribute("type")).toBe("text");
    expect(screen.getByRole("button", { name: "Hide password" }).getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(input.getAttribute("type")).toBe("password");
  });
});
