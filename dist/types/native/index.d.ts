import type { ConnectNative, PickFiles } from "../contract.js";
/** This phone's fetch, held to the chat's own API and named website. */
export declare const chatFetch: (baseUrl: string, site: string) => typeof fetch;
export declare const connectNative: ConnectNative;
export declare const secureChatStore: import("../contract.js").ChatStore;
export declare const pickFiles: PickFiles;
