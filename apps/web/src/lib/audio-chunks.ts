// Normalize oversized audio to mono PCM so each request is independently decodable.
export function wave(samples: Float32Array) {
  const buffer = new ArrayBuffer(44 + samples.length * 2),
    v = new DataView(buffer);
  const tag = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) v.setUint8(offset + i, text.charCodeAt(i));
  };
  tag(0, "RIFF");
  v.setUint32(4, buffer.byteLength - 8, true);
  tag(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true);
  v.setUint32(28, 32000, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  tag(36, "data");
  v.setUint32(40, samples.length * 2, true);
  samples.forEach((n, i) =>
    v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, n)) * 32767), true),
  );
  return buffer;
}
export async function clips(file: File) {
  if (file.size <= 3145728) return [file];
  const context = new OfflineAudioContext(1, 1, 16000);
  const decoded = await context.decodeAudioData(await file.arrayBuffer());
  if (decoded.duration > 1200) throw Error("Recording exceeds 20 minutes");
  const pcm = new Float32Array(decoded.length);
  for (let c = 0; c < decoded.numberOfChannels; c++) {
    const channel = decoded.getChannelData(c);
    for (let i = 0; i < pcm.length; i++) pcm[i] = pcm[i]! + channel[i]! / decoded.numberOfChannels;
  }
  const chunks: Blob[] = [];
  for (let i = 0; i < pcm.length; i += 1440000)
    chunks.push(new Blob([wave(pcm.subarray(i, i + 1440000))], { type: "audio/wav" }));
  return chunks;
}
