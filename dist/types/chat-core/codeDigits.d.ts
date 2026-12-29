export type CodeDigits = {
    readonly digits: string;
    readonly only: boolean;
    readonly runs: readonly string[];
    readonly strong: string;
};
export declare function codeDigits(text: string): CodeDigits;
export declare const MASKED_CODE = "[code]";
export declare const mayHoldCode: (text: string) => boolean;
