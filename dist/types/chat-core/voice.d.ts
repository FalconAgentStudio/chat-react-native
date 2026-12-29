import { RemoteMedia, type RoomLoader } from "./remoteMedia.js";
export * from "./remoteMedia.js";
import { type RecordingMedia } from "./recording.js";
export type { CallRecorder } from "./recording.js";
import { type CallVideo, type VideoPlatform, type DirectAudioTracks } from "./video.js";
export * from "./video.js";
import type { components } from "../api.js";
import type { CallLevels } from "./levels.js";
import type { MqttSocketLike } from "../contracts/VoiceMqtt.js";
export type VoiceSession = components["schemas"]["VoiceSession"];
export type VoicePresentation = "feminine" | "masculine";
export type VoiceEndReason = NonNullable<VoiceSession["ended_reason"]>;
export type VoiceState = "connecting" | "listening" | "thinking" | "speaking" | "ended";
export interface Caption {
    readonly from: "person" | "agent";
    readonly id: string;
    readonly text: string;
    readonly final: boolean;
}
export interface VoiceTurn {
    readonly from: "person" | "agent";
    readonly id: string;
    readonly text: string;
    readonly typed?: true;
    readonly captionId?: string;
}
export type VoiceProblemKind = "recorder_unavailable" | "microphone_denied" | "no_microphone" | "not_supported" | "not_available" | "connection";
export declare class VoiceProblem extends Error {
    readonly name = "VoiceProblem";
    readonly kind: VoiceProblemKind;
    constructor(kind: VoiceProblemKind);
}
export interface VoiceCallEvents {
    readonly state: (state: VoiceState) => void;
    readonly caption: (caption: Caption) => void;
    readonly turn: (turn: VoiceTurn) => void;
    readonly ended: (ended: {
        readonly reason: VoiceEndReason;
        readonly replyOwed: boolean;
        readonly seconds: number;
    }) => void;
    readonly error: (problem: VoiceProblem) => void;
    readonly returned: (text: string) => void;
}
export interface VoiceCall {
    readonly remoteMedia?: RemoteMedia | undefined;
    readonly video?: CallVideo | undefined;
    readonly voiceSession: string;
    readonly voice: VoicePresentation;
    readonly maxSeconds: number;
    readonly state: VoiceState;
    readonly muted: boolean;
    readonly audioMuted: boolean;
    readonly textOnly?: boolean;
    on<K extends keyof VoiceCallEvents>(event: K, listener: VoiceCallEvents[K]): () => void;
    mute(muted: boolean): void;
    muteAudio(muted: boolean): void;
    readonly typedInput?: boolean;
    levels(): CallLevels;
    stop(): Promise<void>;
    type(text: string): boolean;
}
export declare class HeldTyping {
    private held;
    hold(text: string): void;
    deliver(into: (text: string) => boolean, back: (text: string) => void): void;
    giveBack(back: (text: string) => void): void;
}
export interface ChatStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}
export declare function audioMutedRemembered(storage: ChatStorage, agent: string): boolean;
export declare function rememberAudioMuted(storage: ChatStorage, agent: string, muted: boolean): void;
export interface Microphone {
    roomTrack?: {
        enabled: boolean;
    };
    playRemote?(media: RemoteMedia, muted: boolean): {
        mute(value: boolean): void;
        close(): void;
    };
    video?: VideoPlatform;
    onFrame(listener: (pcm: Int16Array) => void): void;
    stop(): void;
}
export interface Speaker {
    play(pcm: Uint8Array): void;
    flush(): void;
    close(): void;
    level?(): number;
}
export interface VoiceMedia extends RecordingMedia {
    microphone(): Promise<Microphone>;
    speaker(): Speaker;
}
export interface VoiceSocketLike {
    binaryType: string;
    send(data: string | ArrayBuffer): void;
    close(code?: number): void;
    addEventListener(type: string, listener: (event: any) => void): void;
}
export interface StartVoiceOptions {
    readonly loadRoom?: RoomLoader;
    readonly recordingNoticeAvailable?: boolean;
    readonly onRecordingLoss?: () => void;
    readonly showRecordingNotice?: (notice: string) => void | Promise<void>;
    readonly voice?: VoicePresentation;
    readonly audioMuted?: boolean;
    readonly textOnly?: boolean;
    readonly onMicrophone?: () => void;
    readonly onDirectAudioTracks?: DirectAudioTracks;
    readonly signal?: AbortSignal;
    readonly media?: VoiceMedia;
    readonly openSocket?: (url: string) => VoiceSocketLike;
    readonly openMqttSocket?: (url: string, protocols: string[]) => MqttSocketLike;
}
export interface VoiceTransport {
    readonly baseUrl: string;
    readonly fetcher: typeof fetch;
    bearer(): string;
    conversation(): string;
}
export interface VoicePlatform {
    readonly loadRoom?: RoomLoader;
    readonly media?: VoiceMedia;
    readonly openSocket?: StartVoiceOptions["openSocket"];
    readonly openMqttSocket?: StartVoiceOptions["openMqttSocket"];
    readonly pageUrl?: string;
}
export declare const MAX_TYPED = 2000;
export declare function startVoice(transport: VoiceTransport, options?: StartVoiceOptions, platform?: VoicePlatform): Promise<VoiceCall>;
export declare function socketUrl(baseUrl: string, relay: string, pageUrl?: string): string;
