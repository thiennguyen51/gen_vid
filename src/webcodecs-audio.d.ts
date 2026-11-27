/* WebCodecs audio types — missing from the DOM lib of TypeScript 5.6 (only what exportVideo.ts uses). */
interface AudioEncoderConfig { codec: string; sampleRate: number; numberOfChannels: number; bitrate?: number }
interface EncodedAudioChunk { readonly type: 'key' | 'delta'; readonly timestamp: number; readonly duration: number | null; readonly byteLength: number; copyTo(dst: AllowSharedBufferSource): void }
interface EncodedAudioChunkMetadata { decoderConfig?: { codec: string; sampleRate: number; numberOfChannels: number; description?: AllowSharedBufferSource } }
interface AudioDataInit { format: 'f32-planar' | 'f32' | 's16' | 's16-planar'; sampleRate: number; numberOfFrames: number; numberOfChannels: number; timestamp: number; data: BufferSource }
declare class AudioData { constructor(init: AudioDataInit); close(): void }
interface AudioEncoderInit { output: (chunk: EncodedAudioChunk, meta?: EncodedAudioChunkMetadata) => void; error: (e: DOMException) => void }
declare class AudioEncoder {
  constructor(init: AudioEncoderInit);
  static isConfigSupported(config: AudioEncoderConfig): Promise<{ supported?: boolean; config?: AudioEncoderConfig }>;
  readonly state: 'unconfigured' | 'configured' | 'closed';
  configure(config: AudioEncoderConfig): void;
  encode(data: AudioData): void;
  flush(): Promise<void>;
  close(): void;
}
