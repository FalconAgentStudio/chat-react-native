import type { Chat, Outgoing, Vars, VarsProblem } from "../chat-core/index.js";
export type VarsTold = VarsProblem | {
    readonly kind: "invalid";
    readonly error: string;
};
export declare class HeldVars {
    #private;
    constructor(tell: (told: VarsTold) => void);
    give(vars: Vars | undefined): void;
    toConnect(agent: string, asks?: boolean, kept?: boolean): Vars;
    opened(chat: Chat): void;
    closed(chat: Chat): void;
    left(): void;
    says(chat: Chat, proof: string): Promise<void>;
    sendable<T extends Outgoing>(chat: Chat, message: T): T;
}
