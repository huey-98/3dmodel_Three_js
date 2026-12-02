// 提示音工厂：每个 createCarbine 实例持有自己的 AudioContext，退出时关闭。
export function createTone(getSound) {
  let audio;
  function tone(freq, dur, gainValue, type) {
    if (!getSound()) return;
    try {
      if (!audio) audio = new AudioContext();
      if (audio.state === 'suspended') audio.resume();
      const t = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.35), t + dur);
      gain.gain.setValueAtTime(gainValue, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // 没有音频设备时仍然可以开火
    }
  }
  tone.dispose = () => {
    if (!audio) return;
    try {
      audio.close();
    } catch {
      // 已经关闭时忽略
    }
    audio = null;
  };
  return tone;
}
