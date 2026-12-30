import type { RefObject } from "react";
import type { CallLevels, Caption, Chat, ChatStorage, StartVoiceOptions, VoiceCall, VoicePresentation, VoiceState, VoiceTurn } from "../chat-core/index.js";
import type { Words } from "./words.js";
export interface Voice {
    readonly typedInput?: boolean | undefined;
    readonly remoteMedia?: VoiceCall["remoteMedia"];
    readonly video?: NonNullable<VoiceCall["video"]>;
    readonly phase: "idle" | "choosing" | "starting" | "live";
    readonly state: VoiceState | null;
    readonly muted: boolean;
    readonly audioMuted: boolean;
    readonly captions: ReadonlyArray<Caption>;
    readonly problem: string | null;
    readonly noticeRef?: RefObject<unknown>;
    readonly recordingNotice?: string | undefined;
    readonly choices: ReadonlyArray<VoicePresentation>;
    press(): void;
    choose(voice: VoicePresentation): void;
    changeVoice(): void;
    mute(muted: boolean): void;
    muteAudio(muted: boolean): void;
    stop(): void;
    drop(): void;
    levels(): CallLevels;
    type(text: string): boolean;
}
export interface VoiceHost {
    readonly storage: ChatStorage;
    noticeShown(drawn: RefObject<unknown>, notice: string): Promise<void>;
}
export declare function useVoice(options: {
    readonly host: VoiceHost;
    readonly agent: string;
    readonly chat: Chat | null;
    readonly words: Words;
    readonly choices: ReadonlyArray<VoicePresentation>;
    readonly defaultVoice: VoicePresentation | undefined;
    readonly onTurn: (turn: VoiceTurn) => void;
    readonly onReturned: (text: string) => void;
    readonly start?: StartVoiceOptions;
    readonly beforeStart?: () => Promise<void> | undefined;
}): Voice;
