export interface Written<F = File> {
    readonly text: string;
    readonly files: ReadonlyArray<F>;
}
export declare class Drafts<F = File> {
    #private;
    writer: string;
    readonly watch: (box: () => void) => () => undefined;
    readonly now: () => Written<F>;
    write(draft: Written<F>): void;
    giveBack(words: Written<F>, by?: string): void;
    turnTo(person: string, still?: boolean): boolean;
    accepted(): void;
    keepOnly(refused?: boolean): void;
    clear(): void;
}
export declare function useDraft<F>(drafts: Drafts<F>, hidden: boolean): readonly [
    Written<F>,
    (next: Partial<Written<F>>) => void
];
export declare const useDrafts: <F = File>() => Drafts<F>;
