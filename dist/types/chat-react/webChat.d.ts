import type { components } from "../api.js";
import type { ChatSkin } from "./chatSkin.js";
import type { Appearance, WidgetSkin } from "./skin.js";
import { readableOn } from "./tone.js";
export { readableOn };
type FromTheApi = components["schemas"]["PublicWebChat"];
export interface WebChatWindow {
    readonly chatKey: string;
    readonly greeting: string;
    readonly title: string;
    readonly subtitle: string;
    readonly placeholder: string;
    readonly suggestedQuestions: ReadonlyArray<string>;
    readonly replyStyle: "stream" | "whole";
    readonly continueDays: number;
    readonly appearance: "bubble" | "inline";
    readonly bubble: {
        readonly corner: "left" | "right";
        readonly x: number;
        readonly y: number;
        readonly icon: FromTheApi["bubble"]["icon"];
        readonly openAfterSeconds: number | null;
    };
    readonly mainColor: string | null;
    readonly iconColor: string | null;
    readonly mainGradient: {
        readonly to: string;
        readonly angle: number;
    } | null;
    readonly colorMode: WidgetSkin["mode"] | null;
    readonly backgroundColor: string | null;
    readonly skin: ChatSkin | null;
    readonly threads?: "one" | "many";
    readonly maxThreads?: number | null;
    readonly allowDownloads?: boolean;
    readonly allowPageRecorders?: boolean;
    readonly attachments: Readonly<FromTheApi["attachments"]>;
    readonly waitingMessages: ReadonlyArray<string>;
}
export declare function webChatFrom(found: FromTheApi): WebChatWindow;
export declare function windowLook(skin: WidgetSkin, window: WebChatWindow | null, deviceIsDark: boolean | null): {
    readonly skin: WidgetSkin;
    readonly appearance: Appearance;
};
export declare function webChatTokens(window: WebChatWindow, colours: {
    readonly window: string;
    readonly text: string;
}): Readonly<Record<string, string>>;
export declare function bubblePlacement(window: WebChatWindow): Readonly<Record<string, string>>;
