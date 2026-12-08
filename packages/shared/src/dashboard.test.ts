import { describe, expect, it } from "vitest";
import { clamp, formatNumber, formatDate, formatRelativeTime, percentOf, sparklinePath } from "./dashboard";

describe("dashboard", () => {
    it("formatNumber compact", () => {
        expect(formatNumber(12400, { compact: true })).toContain("12");
    });
    it("clamp", () => {
        expect(clamp(5, 0, 3)).toBe(3);
        expect(clamp(-1, 0, 3)).toBe(0);
    });
    it("percentOf handles zero", () => {
        expect(percentOf(5, 0)).toBe(0);
        expect(percentOf(5, 10)).toBe(50);
    });
    it("formatDate", () => {
        const s = formatDate(new Date("2024-01-01T00:00:00Z"), { year: "numeric" });
        expect(s).toContain("2024");
    });
    it("formatRelativeTime", () => {
        const s = formatRelativeTime(Date.now() - 60_000);
        expect(typeof s).toBe("string");
    });
    it("sparklinePath", () => {
        const p = sparklinePath([1, 2, 3], { width: 10, height: 10 });
        expect(typeof p).toBe("string");
    });
});