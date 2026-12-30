import type { ChatUploadEntry, VoicePresentation } from "../chat-core/index.js";
export interface Entry {
    readonly greeting: string;
    readonly suggestedQuestions: ReadonlyArray<string>;
    readonly acceptImages: boolean;
    readonly upload?: ChatUploadEntry;
    readonly hasVoice: boolean;
    readonly hasRealtimeText?: boolean;
    readonly recordingNoticeAvailable?: boolean;
    readonly voices?: ReadonlyArray<VoicePresentation>;
    readonly defaultVoice?: VoicePresentation;
}
