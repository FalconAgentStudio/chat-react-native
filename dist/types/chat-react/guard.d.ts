import type { Words } from "./words.js";
export interface OverrideFailed {
    readonly type: "client.override_failed";
    readonly override: string;
    readonly reason: "threw" | "not_supported_yet";
    readonly error?: string;
}
export declare function guarded<T>(name: string, call: () => T, fallback: () => T, report: (failure: OverrideFailed) => void): T;
export declare function guardedAsync<T>(name: string, call: () => T | Promise<T>, fallback: T, report: (failure: OverrideFailed) => void): Promise<T>;
export declare function translated<T extends Words>(words: T, overrides: {
    readonly translate?: (key: string, fallback: string) => string;
} | undefined, report: (failure: OverrideFailed) => void): T;
