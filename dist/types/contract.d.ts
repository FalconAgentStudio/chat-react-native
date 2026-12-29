import type { Chat, ChatFile, ClientSession, ConnectOptions as CoreOptions, VideoCapture, VoicePlatform } from "./chat-core/index.js";
import type { ComponentType } from "react";
import type { StyleProp, ViewStyle } from "react-native";
/** Which chat, and who is in it. */
export interface ChatAddress {
    readonly agent: string;
    readonly baseUrl: string;
    readonly site: string;
    /** The signed-in person's stable id, so chats on a shared phone stay apart. */
    readonly person?: string;
    /** The company's own endpoint that exchanges its message key for a session. */
    readonly session?: () => Promise<ClientSession>;
}
/** `connect` with the phone's own fetch, stream reader, UUIDs and voice. */
export interface NativeConnectOptions extends Omit<CoreOptions, "fetcher" | "readStream" | "randomUUID" | "encodeBase64" | "voicePlatform"> {
    readonly baseUrl: string;
    /**
     * One of the chat's allowed websites, such as `https://app.example.com`,
     * sent as the Origin because an app has none of its own. It chooses which
     * allowed website this app counts as. It proves nothing about who is asking.
     */
    readonly site: string;
    /** Omitted, this chat has no calls. */
    readonly call?: NativeCall;
}
export type ConnectNative = (options: NativeConnectOptions) => Promise<Chat>;
/** What rejoins a chat after the app restarts. Tokens, so secure storage. */
export interface KeptChat {
    readonly visitorId: string;
    readonly visitorToken: string;
    readonly resume: string;
    /** Epoch milliseconds of the last use, for the chat's own quiet time. */
    readonly usedAt: number;
    /** Whom it belongs to, as `writeOwner` writes it: never a name, and never
     * proof. Kept without this, by an earlier version, it may be anybody's. */
    readonly owner?: string;
}
export interface ChatStore {
    load(scope: ChatScope): Promise<KeptChat | null>;
    save(scope: ChatScope, kept: KeptChat): Promise<void>;
    forget(scope: ChatScope): Promise<void>;
}
/** Kept chats never cross an API, a chat or a signed-in person. */
export interface ChatScope {
    readonly baseUrl: string;
    readonly agent: string;
    readonly person?: string;
}
export interface PickedFile extends ChatFile {
    /** A local address the composer can draw a preview from. */
    readonly uri: string;
}
export type PickFrom = "photos" | "camera" | "files";
export type PickResult = {
    readonly kind: "picked";
    readonly files: readonly PickedFile[];
} | {
    readonly kind: "cancelled";
}
/** Refused by the person or the phone; the screen says so and offers Settings. */
 | {
    readonly kind: "denied";
}
/** Some were left out: a type or size this chat does not take. */
 | {
    readonly kind: "refused";
    readonly files: readonly PickedFile[];
    readonly names: readonly string[];
};
/** `accept` is `chatUploadAccept(entry)`; an empty one is never asked. */
export type PickFiles = (from: PickFrom, limits: {
    readonly accept: string;
    readonly maxBytes: number;
    readonly audioMaxBytes: number;
    readonly max: number;
}) => Promise<PickResult>;
/** One call's microphone, speaker and camera. Made once per open chat. */
export interface NativeCall {
    readonly platform: VoicePlatform;
    /**
     * Draws what the camera sees. The call screen keeps it mounted while the
     * camera is shared, because the snapshot engines read pictures from it.
     */
    readonly Preview: ComponentType<{
        readonly capture?: VideoCapture;
        readonly style?: StyleProp<ViewStyle>;
    }>;
    /** Front to back and again; absent when there is one camera. */
    flip?(): Promise<void>;
    /** Loudspeaker, or else whatever the phone would use: a headset or earpiece. */
    loudspeaker(on: boolean): void;
    /** Whether the loudspeaker is asked for. A call starts on it unless a headset
     * is connected, and plugging one in or out turns it off. The phone has the
     * last word: iOS keeps the sound in a connected headset, and Android before
     * 12 chooses for itself. */
    readonly loud: boolean;
    onLoud(listener: () => void): () => void;
    /** How many calls were hung up because the app went to the background. */
    readonly left: number;
    close(): void;
}
export type CreateNativeCall = () => NativeCall;
