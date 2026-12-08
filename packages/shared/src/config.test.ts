import { describe, expect, it } from "vitest";
import { configure, getConfig, resetConfig } from "./config";

describe("config", () => {
    it("merges config", () => {
        resetConfig();
        configure({ locale: "en-US" });
        expect(getConfig().locale).toBe("en-US");
        resetConfig();
        expect(getConfig().locale).toBeUndefined();
    });
});