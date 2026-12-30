import type { components } from "../api.js";
import { type ReplyFile } from "../reply-files/replyFiles.js";
import { type ReadStream } from "./stream.js";
import { type Owner, type OwnerRecord } from "./owner.js";
import { type Vars, type VarsProblem } from "./vars.js";
import type { StartVoiceOptions, VoiceCall, VoicePlatform } from "./voice.js";
export type ClientSession = components["schemas"]["ClientSession"];
export type ClientUpload = components["schemas"]["ClientUpload"];
export type ClientStreamTicket = components["schemas"]["ClientStreamTicket"];
export type PublicSessionIdentity = components["schemas"]["PublicSessionIdentity"];
export type AnsweringIdentity = components["schemas"]["ClientSessionAnsweringIdentity"];
export declare class ChatProblem extends Error {
    readonly name = "ChatProblem";
}
export declare class ChatOver extends ChatProblem {
}
export declare class PersonChanged extends ChatProblem {
    readonly visitorToken: string | undefined;
    constructor(visitorToken?: string);
}
export interface ChatEnd {
    readonly reason: string;
}
export interface ChatFile {
    readonly name: string;
    readonly type: string;
    readonly size: number;
    arrayBuffer(): Promise<ArrayBuffer>;
}
export interface Outgoing {
    readonly choiceId?: string;
    readonly text: string;
    readonly files?: ReadonlyArray<ChatFile>;
    readonly context?: Readonly<Record<string, string>>;
    readonly vars?: Vars;
}
export interface Message {
    readonly id: string;
    readonly from: "visitor" | "agent";
    readonly text: string;
    readonly done: boolean;
    readonly files?: ReadonlyArray<string>;
    readonly media?: ReadonlyArray<ReplyFile>;
    readonly choices?: readonly {
        id: string;
        label: string;
    }[];
    readonly quickReplies?: ReadonlyArray<string>;
}
export type ConnectionState = "connecting" | "open" | "closed" | "failed";
export interface ChatEvents {
    readonly message: (message: Message) => void;
    readonly delta: (delta: {
        readonly id: string;
        readonly text: string;
    }) => void;
    readonly replace: (replace: {
        readonly id: string;
        readonly text: string;
    }) => void;
    readonly state: (state: ConnectionState) => void;
    readonly error: (problem: string) => void;
    readonly identity: (identity: PublicSessionIdentity) => void;
    readonly identifying: (identifying: boolean, outcome?: "passed" | "failed" | "refused" | "unknown") => void;
    readonly named: (person: string, still: boolean) => void;
    readonly visitorFinal: (change: {
        id: string;
        text?: string | null;
    }) => void;
    readonly answering: (who: AnsweringIdentity | null) => void;
    readonly replaced: (conversation: string, refused?: boolean) => void;
    readonly moved: () => void;
    readonly ended: (end: ChatEnd) => void;
    readonly lapsed: () => void;
    readonly vars: (problem: VarsProblem) => void;
}
export interface Proven {
    readonly conversation: string;
    readonly proof: string | (() => Promise<ClientSession>);
}
export interface ConnectOptions {
    readonly watchForeground?: (change: (active: boolean) => void) => () => void;
    readonly uploadEntry?: ChatUploadEntry;
    readonly agent: string;
    readonly bindingLink?: string;
    readonly session?: () => Promise<ClientSession>;
    readonly baseUrl?: string;
    readonly fetcher: typeof fetch;
    readonly readStream: ReadStream;
    readonly randomUUID: () => string;
    readonly encodeBase64: (bytes: Uint8Array) => string;
    readonly voicePlatform?: VoicePlatform;
    readonly entry?: "widget" | "link";
    readonly visitorId?: string;
    readonly visitorToken?: string;
    readonly resume?: string;
    readonly keptVisitorId?: string;
    readonly proven?: Proven;
    readonly owner?: OwnerRecord;
    readonly vars?: Vars;
    readonly after?: string;
    readonly withCredentials?: boolean;
    readonly openStream?: (url: string, after?: string) => EventSourceLike;
}
export interface EventSourceLike {
    addEventListener(type: string, listener: (event: {
        data: string;
    }) => void): void;
    close(): void;
}
export interface Chat {
    readonly conversation: string;
    readonly lapsed: boolean;
    readonly visitorId: string;
    readonly visitorToken: string;
    readonly resume: string;
    readonly rejoined: boolean;
    readonly apart: boolean;
    on<K extends keyof ChatEvents>(event: K, listener: ChatEvents[K]): () => void;
    send(message: string | Outgoing, visitorLineId?: string): Promise<void>;
    readonly identifying: boolean;
    identify(proof: string | (() => Promise<ClientSession>), options?: {
        readonly vars?: Vars;
    }): Promise<void>;
    readonly vars: Vars;
    setVars(vars: Vars): void;
    startAgain(): Promise<void>;
    signOut(options?: {
        readonly ifNamed?: boolean;
        readonly vars?: Vars;
    }): Promise<void>;
    doubt(): void;
    mayBeProved(): void;
    readonly owner: Owner;
    readonly named: string;
    readonly proven: Proven | undefined;
    readonly unsure: boolean;
    readonly identity: PublicSessionIdentity | null;
    readonly answering: AnsweringIdentity | null;
    startVoice(options?: StartVoiceOptions): Promise<VoiceCall>;
    end(): Promise<ChatEnd>;
    forget(): Promise<void>;
    reopen(): Promise<void>;
    close(): void;
}
export type ChatUploadEntry = Pick<components["schemas"]["PublicChatComposition"], "accept_images" | "accept_audio" | "upload_max_bytes" | "audio_max_bytes">;
export declare function chatUploadAccept(entry: ChatUploadEntry): string;
export declare function isChatAudio(type: string): boolean;
export declare function connect(options: ConnectOptions): Promise<Chat>;
export declare function fileRefusal(reason: string | undefined, audioLimit?: number): string | undefined;
export declare function sendWithScan(post: () => Promise<Response>, wait: (ms: number) => Promise<void>): Promise<Response>;
