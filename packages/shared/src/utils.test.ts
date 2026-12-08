import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("utils", () => {
    it("cn merges classes", () => {
        expect(cn("a", false, "b")).toBe("a b");
        expect(cn("p-2", "p-4")).toBe("p-4");
    });
});