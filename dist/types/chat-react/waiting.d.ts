export declare const WAITING_ROTATE_MS = 3000;
export declare function waitingLines(list: ReadonlyArray<string> | undefined): ReadonlyArray<string>;
export declare function waitingStart(lines: ReadonlyArray<string>, turnId: string): number;
export declare function rotateWaiting(lines: ReadonlyArray<string>, turnId: string, show: (at: number) => void): () => void;
