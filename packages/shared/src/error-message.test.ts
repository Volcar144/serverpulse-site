import { describe, expect, it } from "vitest";
import { errorMessage } from "./error-message";

describe("error-message", () => {
    it("returns message from error", () => {
        expect(errorMessage(new Error("boom"))).toBe("boom");
    });
    it("returns string", () => {
        expect(errorMessage("hi")).toBe("hi");
    });
    it("fallback", () => {
        expect(errorMessage(42)).toBe("Something went wrong.");
    });
});