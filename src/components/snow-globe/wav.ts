const SAMPLE_RATE = 16_000;
const HEADER_BYTES = 44;

/**
 * Turns a recording into a mono WAV, at the rate speech models listen at.
 * Browsers each record in their own format, and the model doesn't take
 * Chrome's. Anything past maxSeconds is left off.
 */
export async function toWav(recording: Blob, maxSeconds: number) {
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const audio = await context.decodeAudioData(await recording.arrayBuffer());
  const channels = Array.from({ length: audio.numberOfChannels }, (_, i) =>
    audio.getChannelData(i),
  );
  const length = Math.min(audio.length, maxSeconds * SAMPLE_RATE);

  const wav = new DataView(new ArrayBuffer(HEADER_BYTES + length * 2));
  const writeText = (at: number, text: string) =>
    [...text].forEach((letter, i) => wav.setUint8(at + i, letter.charCodeAt(0)));
  writeText(0, "RIFF");
  wav.setUint32(4, wav.byteLength - 8, true);
  writeText(8, "WAVEfmt ");
  wav.setUint32(16, 16, true);
  wav.setUint16(20, 1, true); // Uncompressed
  wav.setUint16(22, 1, true); // One channel
  wav.setUint32(24, SAMPLE_RATE, true);
  wav.setUint32(28, SAMPLE_RATE * 2, true);
  wav.setUint16(32, 2, true);
  wav.setUint16(34, 16, true);
  writeText(36, "data");
  wav.setUint32(40, length * 2, true);
  for (let i = 0; i < length; i++) {
    const sample = channels.reduce((sum, channel) => sum + channel[i], 0) / channels.length;
    wav.setInt16(HEADER_BYTES + i * 2, Math.max(-1, Math.min(1, sample)) * 0x7fff, true);
  }
  return new Blob([wav], { type: "audio/wav" });
}
