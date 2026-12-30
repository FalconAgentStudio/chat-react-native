import type { ChatSkin } from "./chatSkin.js";
import type { Appearance } from "./skin.js";
export type HeaderStyle = "solid" | "plain" | "gradient";
export declare function headerStyleFor(own: ChatSkin | null, mainColorShown: boolean): HeaderStyle;
export declare function chatLayout(own: ChatSkin | null): Readonly<Record<string, string>>;
export declare function headerTint(accent: string, window: string, text: string, quiet: string): string;
export declare function chatLookTokens(own: ChatSkin | null, appearance: Appearance, colours: {
    readonly accent: string;
    readonly window: string;
    readonly text: string;
    readonly quiet: string;
}): Readonly<Record<string, string>>;
export declare function launcherImageOf(own: ChatSkin | null): {
    readonly src: string;
    readonly alt: string;
} | null;
export { readableOn } from "./tone.js";
