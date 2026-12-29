import type { Caption, VoiceTurn } from "./voice.js";
export declare function heldCaptions(held: ReadonlyArray<Caption>, caption: Caption): ReadonlyArray<Caption>;
export declare function captionsAfterTurn(held: ReadonlyArray<Caption>, turn: Pick<VoiceTurn, "from">): ReadonlyArray<Caption>;
