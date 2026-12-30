import type { components } from "../api.js";
import type { WidgetSkin } from "./skin.js";
export type ChatSkin = components["schemas"]["WebChatSkin"];
export declare function withChatSkin(skin: WidgetSkin, own: ChatSkin | null): WidgetSkin;
