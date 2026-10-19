import { test, expect } from "@playwright/test";
import { watchSignInIdentifier } from "../../src/lib/signInIdentifier";

test("identifier accepts username and email, survives remounts, and leaves password validation intact", async ({ page }) => {
  await page.goto("/");
  // Exercise the actual helper against a Clerk-shaped form without real credentials.
  await page.evaluate(() => {
    const root = document.createElement("div");
    root.id = "sign-in-regression";
    root.innerHTML = `<form><label>Identifier<input name="identifier" type="email" pattern=".+@.+" required></label><input name="password" type="password" minlength="8" required><button>Continue</button></form>`;
    root.querySelector("form")!.addEventListener("submit", (event) => {
      event.preventDefault();
      root.dataset.submitted = "true";
    });
    document.body.replaceChildren(root);
  });
  await page.locator("#sign-in-regression").evaluate(watchSignInIdentifier);
  const identifier = page.locator('input[name="identifier"]');
  await expect(identifier).toHaveAttribute("type", "text");
  await expect(identifier).toHaveAttribute("autocomplete", "username");
  await identifier.fill("george");
  expect(await identifier.evaluate((input: HTMLInputElement) => input.checkValidity())).toBe(true);
  await identifier.fill("person@example.test");
  expect(await identifier.evaluate((input: HTMLInputElement) => input.checkValidity())).toBe(true);
  await expect(page.locator('input[name="password"]')).toHaveAttribute("type", "password");
  await expect(page.locator('input[name="password"]')).toHaveAttribute("minlength", "8");
  await identifier.fill("george");
  await page.locator('input[name="password"]').fill("regression-fixture-only");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#sign-in-regression")).toHaveAttribute("data-submitted", "true");
  await identifier.evaluate((input) => {
    input.outerHTML = '<input name="identifier" type="email" pattern=".+@.+" required>';
  });
  await expect(identifier).toHaveAttribute("type", "text");
  await identifier.fill("george");
  expect(await identifier.evaluate((input: HTMLInputElement) => input.checkValidity())).toBe(true);
  await identifier.fill("");
  expect(await identifier.evaluate((input: HTMLInputElement) => input.checkValidity())).toBe(false);
});

test("the actual mounted Clerk identifier uses text input and accepts a bare username", async ({ page }) => {
  await page.goto("http://localhost:80/sign-in");
  const identifier = page.locator('input[name="identifier"]');
  await expect(identifier).toBeVisible();
  await expect(identifier).toHaveAttribute("type", "text");
  await expect(identifier).toHaveAttribute("autocomplete", "username");
  await identifier.fill("george");
  expect(await identifier.evaluate((input: HTMLInputElement) => input.checkValidity())).toBe(true);
});
