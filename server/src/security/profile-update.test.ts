import { describe, expect, it } from "vitest";
import { profileUpdateBody } from "./profile-update.js";

describe("profile update validation", () => {
  it("accepts legacy accounts with blank or null optional details", () => {
    expect(profileUpdateBody.parse({ name: "New name", phone: "", address: "" })).toMatchObject({
      name: "New name", phone: null, address: null
    });
    expect(profileUpdateBody.parse({ name: "New name", phone: null, address: null })).toMatchObject({
      name: "New name", phone: null, address: null
    });
    expect(profileUpdateBody.parse({ name: null, phone: "0123456789", address: "" })).toMatchObject({
      name: null, phone: "0123456789", address: null
    });
  });

  it("still rejects oversized names and partial phone numbers", () => {
    expect(profileUpdateBody.safeParse({ name: "x".repeat(101), phone: "", address: "" }).success).toBe(false);
    expect(profileUpdateBody.safeParse({ name: "Name", phone: "123", address: "" }).success).toBe(false);
  });
});
