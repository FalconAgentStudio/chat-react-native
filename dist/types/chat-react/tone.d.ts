export declare function contrast(one: string, other: string): number;
export declare function readableOn(hex: string): "#000000" | "#ffffff";
export declare function readableOnBoth(one: string, other: string): "#000000" | "#ffffff";
export declare function laid(over: string, under: string, amount: number): string;
export declare function windowTones(window: string, text: string): Readonly<Record<string, string>>;
export declare const ACTION_FLOOR = 2;
export declare function actionTones(accent: string, window: string, text: string): Readonly<Record<string, string>>;
