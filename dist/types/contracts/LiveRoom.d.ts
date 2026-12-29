import type { components } from "../api.js";
type Settings = components["schemas"]["VoiceWayInSettings"];
export type RoomSettings = Pick<Settings, "room_character_id" | "room_network" | "performances">;
export type RoomCredentials = {
    network: NonNullable<Settings["room_network"]>;
    app: string;
    channel: string;
    participant: string;
    publisher: string;
    token: string;
    expiresAt: number;
};
export declare const roomEngine: {
    readonly provider: "vivix";
    readonly label: "Vivix";
    readonly modelId: "vivix-a1-stream";
    readonly priceVersion: "live-room-unknown";
};
export declare function roomModel(id: unknown): {
    modelId: string;
    provider: "vivix";
    label: "Vivix";
    priceVersion: "live-room-unknown";
} | undefined;
export declare function isRoomProvider(value: unknown): value is typeof roomEngine.provider;
export {};
