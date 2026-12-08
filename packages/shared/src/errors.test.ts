import { describe, expect, it } from "vitest";
import {
    AppError,
    badRequest,
    errorResponse,
    isAppError,
    parseError,
    toAppError,
    unauthorized,
} from "./errors";

describe("errors", () => {
    it("AppError defaults", () => {
        const e = new AppError("boom");
        expect(e.status).toBe(500);
        expect(e.userFacing).toBe(false);
        expect(isAppError(e)).toBe(true);
    });

    it("badRequest factory", () => {
        const e = badRequest("nope");
        expect(e.status).toBe(400);
        expect(e.userFacing).toBe(true);
        expect(e.code).toBe("BAD_REQUEST");
    });

    it("toAppError wraps unknown", () => {
        const e = toAppError(new Error("x"));
        expect(e.status).toBe(500);
        expect(e.userFacing).toBe(false);
    });

    it("errorResponse returns Response", async () => {
        const res = errorResponse(unauthorized("no"));
        expect(res.status).toBe(401);
        const body = await res.json();
        expect(body.error.code).toBe("UNAUTHORIZED");
    });

    it("parseError handles TypeError as network", async () => {
        const e = await parseError(new TypeError("fetch failed"));
        expect(e.code).toBe("NETWORK_ERROR");
    });
});