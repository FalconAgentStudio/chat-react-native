import type { components } from "../api.js";
import { TOKENS_USED } from "./tokensUsed.js";
export { TOKENS_USED };
export type WidgetSkin = components["schemas"]["PublicWidgetSkin"];
export type Appearance = "light" | "dark";
export type StartingPoint = Readonly<Record<string, string>>;
export declare function trimToUsed(tokens: Readonly<Record<string, string>> | undefined): StartingPoint;
export declare function skinTokens(skin: WidgetSkin, appearance: Appearance, base: StartingPoint): Readonly<Record<string, string>>;
export declare function appearanceFor(mode: WidgetSkin["mode"], deviceIsDark: boolean | null): Appearance;
