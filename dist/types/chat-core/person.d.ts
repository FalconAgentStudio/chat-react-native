export interface PersonMark {
    moved(): boolean;
    take(id: string): void;
    watch(look: () => void): () => void;
}
export declare function personMark(agent: string): PersonMark;
