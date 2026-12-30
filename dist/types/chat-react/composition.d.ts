import type { StartingPoint, WidgetSkin } from "./skin.js";
import type { Entry } from "./entry.js";
import { type WebChatWindow } from "./webChat.js";
import type { components } from "../api.js";
type PageAnalytics = components["schemas"]["WidgetAnalytics"];
export declare const FALLBACK_SKIN: WidgetSkin;
export declare const FALLBACK_ENTRY: Entry;
export interface Portrait {
    readonly name: string;
    readonly src: string | null;
    readonly speaksFor?: string;
}
export declare function answeringPortrait(who: {
    readonly name: string;
    readonly speaks?: string;
    readonly headshot_url?: string;
}, baseUrl: string | undefined): Portrait;
export declare function windowPortrait(who: Parameters<typeof answeringPortrait>[0] | null, portrait: Portrait | null, baseUrl: string | undefined): Portrait | null;
export declare function shownPortrait(pictured: Portrait | null, failed: string | null, showAvatar: boolean): Portrait | null;
export declare const initialOf: (text: string) => string;
export declare const portraitInitial: (portrait: Portrait | null, title: string) => string;
export declare function headerFace(portrait: Portrait | null, title: string): {
    readonly photo: string | null;
    readonly initial: string;
};
export interface Composition {
    readonly skin: WidgetSkin;
    readonly entry: Entry;
    readonly companyTheme: Readonly<Record<"light" | "dark", StartingPoint>> | null;
    readonly analytics: PageAnalytics;
    readonly webChat: WebChatWindow | null;
    readonly portrait: Portrait | null;
}
export declare const NOTHING_READ: Composition;
export declare function loadComposition(agent: string, baseUrl?: string, entry?: "widget" | "link"): Promise<Composition | null>;
export type CompositionRead = {
    readonly kind: "read";
    readonly composition: Composition;
} | {
    readonly kind: "refused";
} | {
    readonly kind: "failed";
};
export declare function readComposition(agent: string, baseUrl?: string, entry?: "widget" | "link", fetcher?: typeof fetch): Promise<CompositionRead>;
export declare const READ_RETRY_MS: ReadonlyArray<number>;
export declare function readUntilAnswered(read: () => Promise<CompositionRead>, { retries, wait, wanted, }?: {
    readonly retries?: ReadonlyArray<number>;
    readonly wait?: (ms: number) => Promise<void>;
    readonly wanted?: () => boolean;
}): Promise<CompositionRead>;
export {};
