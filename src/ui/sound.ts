// A finger on paper: soft noise, louder the faster it moves. On a ridge it is brighter and closer.
// No notes and no jingles, and never loud.
export interface Touch { speed: number; height: number }

export const LOUDEST = 0.14;
export const voiceOf = ({ speed, height }: Touch) => ({ gain: Math.min(1, Math.max(0, speed)) * (0.015 + (LOUDEST - 0.015) * Math.min(1, height)), pitch: 500 + 2600 * Math.min(1, height) });

export function noiseVoice(ctx: BaseAudioContext) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = buffer.getChannelData(0);
  let s = 12345;
  for (let i = 0; i < data.length; i++) data[i] = ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const source = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain();
  source.buffer = buffer; source.loop = true;
  band.type = 'bandpass'; band.Q.value = 0.8; band.frequency.value = 500;
  gain.gain.value = 0;
  source.connect(band).connect(gain).connect(ctx.destination);
  source.start();
  return {
    /** Changes are smoothed, so that nothing clicks. */
    set(touch: Touch, when = ctx.currentTime) {
      const v = voiceOf(touch);
      gain.gain.setTargetAtTime(v.gain, when, 0.02);
      band.frequency.setTargetAtTime(v.pitch, when, 0.012);
    },
  };
}
