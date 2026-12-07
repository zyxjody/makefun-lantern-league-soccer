export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
  }

  ensure() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return true;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;
    this.context = new AudioContextClass();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.42;
    this.master.connect(this.context.destination);
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.context.currentTime, 0.03);
    }
    return this.muted;
  }

  tone({ frequency = 440, endFrequency = frequency, duration = 0.12, type = 'sine', gain = 0.12, delay = 0 }) {
    if (!this.ensure()) return;
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope).connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  noise({ duration = 0.25, gain = 0.08, filterFrequency = 900, delay = 0 }) {
    if (!this.ensure()) return;
    const start = this.context.currentTime + delay;
    const frames = Math.max(1, Math.floor(this.context.sampleRate * duration));
    const buffer = this.context.createBuffer(1, frames, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    }
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const envelope = this.context.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = filterFrequency;
    filter.Q.value = 0.65;
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain, start + Math.min(0.08, duration / 3));
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(envelope).connect(this.master);
    source.start(start);
  }

  kick(power = 0.5) {
    this.tone({ frequency: 118, endFrequency: 48, duration: 0.11, type: 'sine', gain: 0.12 + power * 0.13 });
    this.noise({ duration: 0.07, gain: 0.035 + power * 0.04, filterFrequency: 620 });
  }

  pass() {
    this.kick(0.28);
  }

  tackle() {
    this.noise({ duration: 0.14, gain: 0.07, filterFrequency: 420 });
    this.tone({ frequency: 82, endFrequency: 45, duration: 0.13, gain: 0.07 });
  }

  post() {
    this.tone({ frequency: 1180, endFrequency: 930, duration: 0.34, type: 'triangle', gain: 0.09 });
  }

  whistle(long = false) {
    const pulses = long ? 3 : 1;
    for (let i = 0; i < pulses; i += 1) {
      this.tone({
        frequency: 2350,
        endFrequency: 2180,
        duration: long ? 0.24 : 0.16,
        type: 'square',
        gain: 0.035,
        delay: i * 0.28,
      });
    }
  }

  crowdSwell(big = false) {
    this.noise({ duration: big ? 1.5 : 0.65, gain: big ? 0.16 : 0.07, filterFrequency: 1150 });
    this.noise({ duration: big ? 1.1 : 0.45, gain: big ? 0.1 : 0.045, filterFrequency: 720, delay: 0.08 });
  }

  goal() {
    this.whistle(false);
    this.crowdSwell(true);
    [392, 523, 659, 784].forEach((frequency, index) => {
      this.tone({ frequency, duration: 0.34, type: 'triangle', gain: 0.075, delay: index * 0.09 });
    });
  }

  ui() {
    this.tone({ frequency: 660, endFrequency: 880, duration: 0.08, type: 'triangle', gain: 0.045 });
  }
}
