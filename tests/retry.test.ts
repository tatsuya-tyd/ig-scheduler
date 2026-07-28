import { describe, it, expect } from "vitest";
import { classifyError } from "../lib/scheduler/retry";
import { GraphApiError } from "../lib/instagram/graphClient";

describe("classifyError", () => {
  it("classifies rate-limit Graph API errors as retryable", () => {
    expect(classifyError(new GraphApiError("rate limited", { code: 4 }))).toBe("retryable");
    expect(classifyError(new GraphApiError("page limit", { code: 32 }))).toBe("retryable");
  });

  it("classifies invalid-parameter Graph API errors as terminal", () => {
    expect(classifyError(new GraphApiError("invalid image url", { code: 100 }))).toBe("terminal");
  });

  it("classifies a container processing timeout as retryable", () => {
    expect(classifyError(new Error("Timed out waiting for media container c1 to finish processing"))).toBe(
      "retryable",
    );
  });

  it("classifies a container ERROR status as terminal", () => {
    expect(classifyError(new Error("Media container c1 failed processing with status ERROR"))).toBe("terminal");
  });

  it("treats unrecognized errors as retryable by default", () => {
    expect(classifyError(new Error("network hiccup"))).toBe("retryable");
    expect(classifyError("not even an Error instance")).toBe("retryable");
  });
});
