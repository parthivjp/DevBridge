import { test, expect } from "@playwright/test";

test("mentor and student complete a private session flow", async ({ browser }) => {
  test.skip(
    !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    "Supabase public credentials are required"
  );

  const mentorContext = await browser.newContext();
  const studentContext = await browser.newContext();
  const mentor = await mentorContext.newPage();
  const student = await studentContext.newPage();
  const timestamp = Date.now();

  await mentor.goto("/signup");
  await mentor.getByLabel("Display name").fill("Mentor");
  await mentor.getByLabel("Email").fill(`mentor-${timestamp}@example.com`);
  await mentor.getByLabel("Password").fill("MentorPass123!");
  await mentor.getByLabel("mentor").check();
  await mentor.getByRole("button", { name: "Create account" }).click();
  await mentor.waitForURL("/dashboard");

  await student.goto("/signup");
  await student.getByLabel("Display name").fill("Student");
  await student.getByLabel("Email").fill(`student-${timestamp}@example.com`);
  await student.getByLabel("Password").fill("StudentPass123!");
  await student.getByLabel("student").check();
  await student.getByRole("button", { name: "Create account" }).click();
  await student.waitForURL("/dashboard");

  await mentor.getByLabel("Session title").fill("Playwright mentorship");
  await mentor.getByRole("button", { name: "Create session" }).click();
  const invite = await mentor.getByText(/\/session\/.+\?invite=/).textContent();
  expect(invite).toBeTruthy();

  await student.goto(invite!);
  await mentor.getByRole("button", { name: "Start" }).click();
  await mentor.getByRole("textbox", { name: "Chat message" }).fill("Hello from mentor");
  await mentor.getByRole("button", { name: "Send" }).click();
  await student.getByRole("textbox", { name: "Chat message" }).fill("Hello from student");
  await student.getByRole("button", { name: "Send" }).click();
  await expect(student.getByText("Hello from mentor")).toBeVisible();

  await student.reload();
  await expect(student.getByText("Hello from mentor")).toBeVisible();
  await mentor.getByRole("button", { name: "End" }).click();
  await expect(mentor.getByText("This session has ended")).toBeVisible();
  await expect(student.getByText("This session has ended")).toBeVisible();

  await mentorContext.close();
  await studentContext.close();
});
