import { describe, expect, it } from "vitest";
import { extractInviteToken } from "@/lib/invite-token";

describe("extractInviteToken", () => {
  const sampleToken = "a1b2c3d4e5f60718293a4b5c6d7e8f90";

  it("extracts token from full http and https invite URLs", () => {
    expect(
      extractInviteToken(`http://localhost:3000/invite/${sampleToken}`)
    ).toBe(sampleToken);
    expect(
      extractInviteToken(
        `https://kanban.example.com/invite/${sampleToken}/?ref=share#top`
      )
    ).toBe(sampleToken);
  });

  it("extracts token from relative invite paths", () => {
    expect(extractInviteToken(`/invite/${sampleToken}`)).toBe(sampleToken);
    expect(extractInviteToken(`  /invite/${sampleToken}/  `)).toBe(
      sampleToken
    );
  });

  it("accepts valid raw tokens directly", () => {
    expect(extractInviteToken(sampleToken)).toBe(sampleToken);
    expect(extractInviteToken(`  ${sampleToken}  `)).toBe(sampleToken);
  });

  it("returns null for empty or invalid inputs", () => {
    expect(extractInviteToken("")).toBeNull();
    expect(extractInviteToken("   ")).toBeNull();
    expect(extractInviteToken("short")).toBeNull();
    expect(extractInviteToken("https://example.com/invite/")).toBeNull();
    expect(extractInviteToken("invalid token with spaces")).toBeNull();
  });
});
