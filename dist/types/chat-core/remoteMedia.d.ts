import type { RoomCredentials } from "../contracts/LiveRoom.js";
export type { RoomCredentials };
export type RemoteSnapshot = Readonly<{
    audio?: unknown;
    video?: unknown;
    state: "waiting" | "playing" | "stalled" | "ended";
    soundBlocked: boolean;
}>;
export declare class RemoteMedia {
    private listeners;
    private snapshot;
    get current(): Readonly<{
        audio?: unknown;
        video?: unknown;
        state: "waiting" | "playing" | "stalled" | "ended";
        soundBlocked: boolean;
    }>;
    subscribe(listener: (value: RemoteSnapshot) => void): () => void;
    update(change: Partial<RemoteSnapshot>): void;
    firstFrame(): void;
    stalled(detached?: boolean): void;
    blocked(soundBlocked: boolean): void;
    end(): void;
}
export declare function watchRoomTracks(media: RemoteMedia, mic: unknown, lost: () => void): () => void;
export interface MediaRoom {
    join(grant: RoomCredentials, local: unknown, media: RemoteMedia, lost: () => void): Promise<void>;
    leave(): Promise<void>;
}
export type RoomLoader = (network: RoomCredentials["network"]) => Promise<MediaRoom>;
type Adapters = typeof import("./rooms.js");
export declare function mediaRoomLoader(imports: {
    agora: () => Promise<Parameters<Adapters["agoraRoom"]>[0]>;
    trtc: () => Promise<Parameters<Adapters["trtcRoom"]>[0]>;
}): RoomLoader;
