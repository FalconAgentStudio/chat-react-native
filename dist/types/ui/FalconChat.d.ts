import type { ChatAddress, ChatHooks, CreateNativeCall } from "../contract.js";
export interface FalconChatProps extends ChatAddress, ChatHooks {
    /** Draws a close button in the header. */
    readonly onClose?: () => void;
    /** `createNativeCall` from this package's `calls` entry. Omitted, there are
     * no calls even where the agent talks. */
    readonly calls?: CreateNativeCall;
    /** A font family this app has already loaded. */
    readonly font?: string;
    readonly locale?: string;
    /** Height of anything the app draws above the chat, for the keyboard. */
    readonly keyboardOffset?: number;
}
/** The whole chat: text, files, voice and camera. It fills its parent. */
export declare function FalconChat(props: FalconChatProps): import("react").JSX.Element;
