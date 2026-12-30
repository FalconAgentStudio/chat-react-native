export type VarValue = string | number | boolean;
export type Vars = Readonly<Record<string, VarValue | undefined>>;
export interface VarsProblem {
    readonly kind: "ignored" | "refused";
    readonly names: ReadonlyArray<string>;
}
export interface SentVars {
    readonly headers: Readonly<Record<string, string>>;
    readonly names: ReadonlyMap<string, string>;
}
export declare function varHeaders(vars: Vars): SentVars;
export declare function ignoredVars(answer: Response, sent: SentVars): string[];
export declare function takeVars(vars: Vars): Vars;
export declare const NO_VARS: Vars;
