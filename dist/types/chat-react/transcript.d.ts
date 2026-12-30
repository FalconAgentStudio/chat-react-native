import type { Message, VoiceTurn } from "../chat-core/index.js";
export declare function withDelta(held: ReadonlyArray<Message>, id: string, text: string): ReadonlyArray<Message>;
export declare function withReplace(held: ReadonlyArray<Message>, id: string, text: string): ReadonlyArray<Message>;
export declare function withMessage(held: ReadonlyArray<Message>, message: Message): ReadonlyArray<Message>;
export declare const captionBubble: (captionId: string) => string;
export declare function withAnswer(held: ReadonlyArray<Message>, turn: Pick<VoiceTurn, "id" | "text" | "captionId">): ReadonlyArray<Message>;
export declare function withoutPartialAnswers(held: ReadonlyArray<Message>): ReadonlyArray<Message>;
export declare const isCutAnswer: (id: string) => boolean;
export declare function withPartialAnswersKept(held: ReadonlyArray<Message>, stamp: string): ReadonlyArray<Message>;
export declare function withVisitor(held: ReadonlyArray<Message>, id: string, text: string, files: ReadonlyArray<{
    readonly name: string;
}>): ReadonlyArray<Message>;
export declare function confirmVisitor(held: ReadonlyArray<Message>, id: string, text: string | null | undefined): ReadonlyArray<Message>;
export declare function withLines<M extends {
    readonly id: string;
}>(other: ReadonlyArray<M>, latest: ReadonlyArray<M>): ReadonlyArray<M>;
export declare const maySayCode: (messages: ReadonlyArray<Pick<Message, "from" | "text">>) => boolean;
