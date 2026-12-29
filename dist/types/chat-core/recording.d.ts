import type { VoiceSession, VoiceTransport, StartVoiceOptions } from "./voice.js";
export interface CallRecorder {
    start(): void;
    mute(value: boolean): void;
    finish(): Promise<void>;
}
export interface RecordingMedia {
    speakNotice?(notice: string, signal?: AbortSignal): Promise<void>;
    recorder?(send: (pcm: string) => Promise<void>, intervalMs: number, onLoss?: () => void): CallRecorder;
}
export declare function prepareRecording(transport: VoiceTransport, session: VoiceSession, options: StartVoiceOptions, media: RecordingMedia, timeoutMs: number): Promise<CallRecorder | undefined>;
