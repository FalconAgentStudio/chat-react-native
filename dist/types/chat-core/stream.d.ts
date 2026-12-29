import type { EventSourceLike } from "./transport.js";
export type ReadStream = (response: Response) => AsyncIterable<Uint8Array>;
export declare function openEventStream(url: string, fetcher: typeof fetch, readStream: ReadStream, credentials?: "omit" | "include" | "same-origin", after?: string): EventSourceLike;
