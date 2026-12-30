export type PageEventType = "widget.opened" | "widget.closed" | "conversation.started" | "conversation.ended" | "conversation.resumed" | "message" | "tool.called" | "tool.completed" | "handed_off" | "identified" | "rated";
interface Base {
    readonly type: PageEventType;
}
export interface WidgetOpened extends Base {
    readonly type: "widget.opened" | "widget.closed";
    readonly page_url: string;
}
export interface ConversationStarted extends Base {
    readonly type: "conversation.started";
    readonly conversation: string;
    readonly agent: string;
    readonly channel: "widget" | "link";
    readonly page_url: string;
}
export interface ConversationEnded extends Base {
    readonly type: "conversation.ended";
    readonly reason: string;
    readonly duration: number;
    readonly message_count: number;
}
export interface MessageEvent extends Base {
    readonly type: "message";
    readonly direction: "in" | "out";
    readonly id: string;
    readonly length: number;
    readonly conversation: string;
    readonly at: string;
    readonly text?: string;
}
export interface ToolCalled extends Base {
    readonly type: "tool.called";
    readonly tool: string;
    readonly label: string;
    readonly call: string;
}
export interface ToolCompleted extends Base {
    readonly type: "tool.completed";
    readonly tool: string;
    readonly call: string;
    readonly ok: boolean;
    readonly duration_ms: number;
    readonly error?: string;
}
export interface Identified extends Base {
    readonly type: "handed_off" | "identified";
    readonly proof: string;
}
export interface Rated extends Base {
    readonly type: "conversation.resumed" | "rated";
    readonly gap?: number;
    readonly rating?: number;
}
export type PageEvent = WidgetOpened | ConversationStarted | ConversationEnded | MessageEvent | ToolCalled | ToolCompleted | Identified | Rated;
export declare const RAISED_HERE: ReadonlyArray<PageEventType>;
export declare function deliver<T = PageEvent>(to: ((event: T) => void) | undefined, event: T): void;
export declare function pageUrl(): string;
export {};
