export interface Owner {
    readonly person: string;
    readonly named: boolean;
    readonly confirmed: boolean;
}
export declare const NOBODY: Owner;
export declare const SOMEBODY: Owner;
export declare const namedOnly: (person: string) => Owner;
export type Heard = "asked" | "accepted" | "other" | "refused" | "unanswered" | "nobody" | "silent" | "code";
export interface Verdict {
    readonly chat: "keep" | "hide" | "new";
    readonly owner: Owner;
}
export declare function whoseChat(owner: Owner, who: string, heard: Heard): Verdict;
export declare const carries: (from: string, to: string, accepted?: boolean) => boolean;
export declare const writeOwner: ({ person, named, confirmed }: Owner) => string;
export declare function readOwner(kept: string | undefined): Owner;
export interface OwnerRecord {
    read(): string;
    write(kept: string): void;
}
export declare function personKey(agent: string, proof: string | object): string;
