import type { Appearance, StartingPoint, WidgetSkin } from "./skin.js";
type Tokens = Readonly<Record<Appearance, StartingPoint>>;
export declare function startingPoints(startFrom: WidgetSkin["start_from"], companyTheme: Tokens | null): Tokens;
export {};
