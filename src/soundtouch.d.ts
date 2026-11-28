/* soundtouchjs (time stretch, pitch kept): the parts used by src/lib/exportVideo.ts */
declare module 'soundtouchjs' {
  export class SoundTouch { tempo: number; rate: number; pitch: number }
  /** source: extract(target interleaved L/R, numFrames, position) → frames written */
  export class SimpleFilter {
    constructor(source: { extract(target: Float32Array, numFrames: number, position: number): number }, pipe: SoundTouch);
    extract(target: Float32Array, numFrames: number): number;
  }
}
