import type { CallLevels, Caption, VoiceState } from "../chat-core/index.js";
export { SILENT, floatLevel, pcmLevel, loudness, type CallLevels, } from "../chat-core/index.js";
import type { Words } from "./words.js";
export type CallStage = "choosing" | "connecting" | "listening" | "thinking" | "speaking" | "muted";
export declare function callStage(phase: "idle" | "choosing" | "starting" | "live", state: VoiceState | null, muted: boolean): CallStage;
export declare function statusOf(stage: CallStage, words: Words): string;
export declare function eased(from: number, to: number, ms: number): number;
export declare function drivenBy(stage: CallStage, levels: CallLevels): number;
export declare function calmStep(level: number): number;
export declare function lastWords(text: string, most?: number): string;
export interface SaidLast {
    readonly from: "person" | "visitor" | "agent";
    readonly text: string;
}
export interface CaptionLine extends SaidLast {
    readonly live: boolean;
}
export declare function captionLine(captions: ReadonlyArray<Caption>, said: SaidLast | null): CaptionLine | null;
export interface RingLook {
    readonly opacity: string;
    readonly transform: string;
    readonly boxShadow: string;
}
export declare function ringLook(stage: CallStage, ring: number, swing: number): RingLook;
export declare function calmWidth(step: number): string;
