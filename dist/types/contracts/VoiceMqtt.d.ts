export declare function encodeVoiceFrame(frame: string | Uint8Array): Uint8Array;
export declare function decodeVoiceFrame(payload: Uint8Array): string | Uint8Array | null;
export declare function encodeLength(length: number): Uint8Array;
export declare function decodeLength(buffer: Uint8Array, at: number): {
    value: number;
    size: number;
} | null;
export declare function connectPacket(input: {
    clientId: string;
    keepAliveSeconds: number;
    username?: string;
    password?: string;
}): Uint8Array;
export declare function subscribePacket(packetId: number, topic: string): Uint8Array;
export declare function publishPacket(topic: string, payload: Uint8Array): Uint8Array;
export declare const PINGREQ: Uint8Array<ArrayBuffer>;
export declare const DISCONNECT: Uint8Array<ArrayBuffer>;
export type MqttPacket = {
    type: "connack";
    code: number;
} | {
    type: "suback";
    packetId: number;
    granted: number;
} | {
    type: "publish";
    topic: string;
    payload: Uint8Array;
} | {
    type: "pingresp";
} | {
    type: "other";
    header: number;
};
export declare class MqttReader {
    private buffer;
    push(chunk: Uint8Array): MqttPacket[];
}
export interface MqttSocketLike {
    binaryType: string;
    readonly readyState: number;
    send(data: Uint8Array): void;
    close(code?: number): void;
    addEventListener(type: string, listener: (event: any) => void): void;
}
export type MqttLiteOptions = {
    url: string;
    clientId: string;
    username?: string;
    password?: string;
    keepAliveSeconds?: number;
    timeoutMs?: number;
    openSocket?: (url: string, protocols: string[]) => MqttSocketLike;
};
export declare class MqttLite {
    private readonly o;
    private socket;
    private readonly reader;
    private nextId;
    private readonly acks;
    private connected;
    private ping;
    private lastHeard;
    private closedResolve;
    readonly closed: Promise<void>;
    private isClosed;
    onMessage: (topic: string, payload: Uint8Array) => void;
    constructor(options: MqttLiteOptions);
    connect(): Promise<void>;
    private open;
    subscribe(topic: string): Promise<void>;
    publish(topic: string, payload: Uint8Array): void;
    close(): void;
    private receive;
    private write;
    private gone;
    private within;
}
