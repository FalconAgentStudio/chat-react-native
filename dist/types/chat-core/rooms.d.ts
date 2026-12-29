import type { MediaRoom } from "./remoteMedia.js";
type Kind = "audio" | "video";
type Track = {
    getMediaStreamTrack(): unknown;
};
type User = {
    uid: string | number;
    audioTrack?: Track;
    videoTrack?: Track;
};
type Local = {
    close(): void;
};
interface Agora {
    createCustomAudioTrack(options: {
        mediaStreamTrack: unknown;
    }): Local;
    createClient(options: {
        mode: "rtc";
        codec: "vp8";
    }): {
        on(event: "user-published" | "user-unpublished", listener: (user: User, kind: Kind) => void): void;
        on(event: "user-left", listener: (user: User) => void): void;
        on(event: "connection-state-change", listener: (state: string) => void): void;
        join(app: string, channel: string, token: string, uid: string | number): Promise<unknown>;
        subscribe(user: User, kind: Kind): Promise<unknown>;
        publish(track: Local): Promise<void>;
        removeAllListeners(): void;
        leave(): Promise<void>;
    };
}
export declare function agoraRoom(sdk: Agora): MediaRoom;
interface Trtc {
    EVENT: Record<string, string>;
    TYPE: {
        SCENE_RTC: unknown;
    };
    create(): {
        on(name: string, handler: (data: {
            userId: string;
            streamType: unknown;
            state?: string;
        }) => void): void;
        enterRoom(settings: object): Promise<void>;
        startLocalAudio(settings: object): Promise<void>;
        muteRemoteAudio(user: string, mute: boolean): Promise<void>;
        setRemoteAudioVolume(user: string, volume: number): void | Promise<void>;
        getAudioTrack(config: {
            userId: string;
        }): unknown;
        startRemoteVideo(settings: object): Promise<void>;
        getVideoTrack(settings: object): unknown;
        stopLocalAudio(): Promise<void>;
        exitRoom(): Promise<void>;
        destroy(): void;
    };
}
export declare function trtcRoom(sdk: Trtc): MediaRoom;
export {};
