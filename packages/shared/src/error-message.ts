import { parseError } from "./errors";

/**
 * Turn anything thrown into a short, user-facing message.
 *
 * @example
 * try { await save() } catch (e) { toast(getErrorMessage(e)) }
 */
export async function getErrorMessage(err: unknown): Promise<string> {
    const appError = await parseError(err);
    return appError.userFacing ? appError.message : "Something went wrong.";
}

/** Synchronous variant for already-parsed values. */
export function errorMessage(err: unknown): string {
    if (err && typeof err === "object" && "message" in err && typeof (err as { message: unknown }).message === "string") {
        return (err as { message: string }).message;
    }
    if (typeof err === "string") return err;
    return "Something went wrong.";
}