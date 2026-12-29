export type VideoSource = "camera" | "screen";
export type VideoTransport = "webrtc_track" | "snapshot";
export type ShareSource = VideoSource | "file";
export type ShareRequest = VideoSource | {
    readonly file: unknown;
};
export type VideoStopReason = "ended" | "permission" | "background" | "hangup" | "failed" | "shared";
export interface VideoCapture {
    readonly track?: unknown;
    readonly frames?: unknown;
    readonly still?: boolean;
    stop(): void;
    onEnded(listener: () => void): void;
}
export interface CameraSource {
    open(): Promise<VideoCapture>;
}
export interface ScreenSource {
    open(): Promise<VideoCapture>;
}
export interface FileSource {
    open(file: unknown): Promise<VideoCapture>;
}
export interface FrameBounds {
    readonly maxSide: number;
    readonly maxChars: number;
}
export interface FrameEncoder {
    jpeg(capture: VideoCapture, bounds: FrameBounds): Promise<string | null>;
}
export type DirectAudioTracks = (tracks: {
    readonly local: unknown;
    readonly remote: unknown;
} | null) => void;
export interface PeerAdapter {
    sendEvent?(json: string): void;
    offer(): Promise<string>;
    answer(sdp: string): Promise<void>;
    replace(track: unknown | null): Promise<void>;
    mute(muted: boolean): void;
    muteAudio(muted: boolean): void;
    close(): void;
}
export interface AppLifecycle {
    onBackground(listener: () => void): () => void;
}
export interface VideoPlatform {
    readonly camera?: CameraSource;
    readonly screen?: ScreenSource;
    readonly file?: FileSource;
    readonly encoder?: FrameEncoder;
    readonly lifecycle?: AppLifecycle;
    readonly googleWebRTC?: boolean;
    peer?(failed: () => void, googleEvent?: (json: string) => void, onTracks?: DirectAudioTracks, videoAllowed?: boolean): PeerAdapter;
}
export declare const FRAME_BOUNDS: FrameBounds;
export declare const FRAME_INTERVAL_MS = 1000;
export declare function videoCapability(input: {
    readonly rtcAnswered: boolean;
    readonly visualInput: boolean;
    readonly platform?: VideoPlatform | undefined;
}): VideoTransport | undefined;
export declare function shareSources(platform: VideoPlatform, transport: VideoTransport): ShareSource[];
export declare function fitWithin(width: number, height: number, maxSide?: number): {
    width: number;
    height: number;
};
export declare function frameWithinBounds(jpeg: unknown, bounds?: FrameBounds): jpeg is string;
export declare function framePacer(intervalMs?: number): {
    due(now: number): boolean;
    wait(now: number): number;
    sent(now: number): void;
};
export interface CallVideo {
    readonly transport: VideoTransport;
    readonly sources: readonly ShareSource[];
    share(source: ShareRequest | null): Promise<void>;
    onChange(listener: (source: ShareSource | null, reason?: VideoStopReason) => void): () => void;
    close(): void;
}
export declare function videoCall(platform: VideoPlatform, report: (active: boolean) => void, failed: () => void, googleEvent?: (json: string) => void, onTracks?: DirectAudioTracks, videoAllowed?: boolean): {
    peer: PeerAdapter;
    transport: VideoTransport;
    sources: readonly ShareSource[];
    share(source: ShareRequest | null): Promise<void>;
    onChange(listener: (source: ShareSource | null, reason?: VideoStopReason) => void): () => void;
    close(): void;
};
export declare function snapshotVideo(platform: VideoPlatform, send: (jpeg: string) => boolean, options?: {
    readonly bounds?: FrameBounds;
    readonly intervalMs?: number;
    readonly now?: () => number;
    readonly timers?: {
        set(fn: () => void, ms: number): unknown;
        clear(handle: unknown): void;
    };
}): CallVideo;
