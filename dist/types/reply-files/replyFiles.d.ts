export interface ReplyFile {
    readonly name: string;
    readonly kind: "image" | "video" | "audio" | "document";
    readonly link: string;
    readonly download_link?: string;
    readonly unavailable?: true;
    readonly caption?: string;
    readonly alt?: string;
}
export declare const REPLY_FILES_MAX = 10;
export declare function replyFilesOf(value: unknown): ReadonlyArray<ReplyFile>;
