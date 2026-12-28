import { describe, expect, it } from "vitest";
import {
  hashPassword,
  hashToken,
  makeInitials,
  normalizeEmail,
  safeRedirectPath,
  slugifyWorkspaceName,
  verifyPassword,
} from "./auth-repo";

describe("auth-repo pure security helpers", () => {
  it("normalizes emails case-insensitively and trims whitespace", () => {
    expect(normalizeEmail("  Alice@Example.COM ")).toBe("alice@example.com");
  });

  it("hashes and verifies passwords with scrypt and random salts", () => {
    const h1 = hashPassword("correct horse battery staple");
    const h2 = hashPassword("correct horse battery staple");
    expect(h1).not.toBe(h2);
    expect(verifyPassword("correct horse battery staple", h1)).toBe(true);
    expect(verifyPassword("wrong password", h1)).toBe(false);
    expect(verifyPassword("anything", null)).toBe(false);
  });

  it("hashes tokens deterministically with SHA-256", () => {
    expect(hashToken("tok_abc")).toBe(hashToken("tok_abc"));
    expect(hashToken("tok_abc")).not.toBe(hashToken("tok_xyz"));
  });

  it("generates clean workspace slugs and avoids reserved words", () => {
    expect(slugifyWorkspaceName("Aadar's Studio!")).toBe("aadar-s-studio");
    expect(slugifyWorkspaceName("admin")).not.toBe("admin");
    expect(slugifyWorkspaceName("signin")).not.toBe("signin");
  });

  it("blocks open redirects", () => {
    expect(safeRedirectPath("https://evil.com", "/onboarding")).toBe("/onboarding");
    expect(safeRedirectPath("//evil.com", "/onboarding")).toBe("/onboarding");
    expect(safeRedirectPath("/app/w/ws_123", "/onboarding")).toBe("/app/w/ws_123");
  });

  it("derives clean initials", () => {
    expect(makeInitials("Maya Lin")).toBe("ML");
    expect(makeInitials("Aadarsh")).toBe("AA");
  });
});
