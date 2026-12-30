import { type ChatUploadEntry } from "../chat-core/index.js";
import type { WebChatWindow } from "./webChat.js";
export declare function uploadEntryFor(entry: {
    readonly acceptImages: boolean;
    readonly upload?: ChatUploadEntry;
}, webChat: Pick<WebChatWindow, "attachments"> | null): ChatUploadEntry;
export declare function pickerAccept(entry: ChatUploadEntry): string;
export declare function isAudioFile(type: string): boolean;
