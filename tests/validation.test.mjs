import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { postSchema } from "../dist/server/validation.js";

describe("post validation", () => {
  it("accepts text-only posts and uploaded media", () => {
    assert.equal(postSchema.safeParse({ content: "今天很开心" }).success, true);
    assert.equal(postSchema.safeParse({ content: "旅行", mediaUrl: "/uploads/photo.jpg", mediaType: "image" }).success, true);
    assert.equal(postSchema.safeParse({ content: "日落", mediaUrl: "/images/sunset.svg", mediaType: "image" }).success, true);
  });

  it("rejects incomplete or unsafe media references", () => {
    assert.equal(postSchema.safeParse({ content: "旅行", mediaUrl: "/uploads/photo.jpg" }).success, false);
    assert.equal(postSchema.safeParse({ content: "旅行", mediaUrl: "javascript:alert(1)", mediaType: "image" }).success, false);
  });

  it("enforces non-empty content within the database length limit", () => {
    assert.equal(postSchema.safeParse({ content: "  " }).success, false);
    assert.equal(postSchema.safeParse({ content: "a".repeat(2001) }).success, false);
  });
});
