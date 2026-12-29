import type { ChatScope } from "../contract.js";
/** Removes everything this phone keeps of a chat: its tokens and its words.
 * For the app to call when a person signs out. */
export declare function forgetChat(scope: ChatScope): Promise<void>;
