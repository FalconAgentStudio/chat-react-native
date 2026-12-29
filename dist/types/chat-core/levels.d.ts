export interface CallLevels {
    readonly person: number;
    readonly agent: number;
}
export declare const SILENT: CallLevels;
export declare function loudness(rms: number): number;
export declare const pcmLevel: (pcm: Int16Array) => number;
export declare const floatLevel: (samples: Float32Array) => number;
