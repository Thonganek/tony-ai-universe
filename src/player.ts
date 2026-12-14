import { initial } from "./studio";
/** Seconds into the last scene at which the 3D title lands (world.ts syncs to this). */
export const slam = 1.9;
// Trailer-style hits: every scene start, plus the title landing in the finale.
const hits = [0, 10, 20, 30, 40, 50, 50 + slam];
class Player {
  ctx?: AudioContext;
  song?: AudioBuffer;
  tracks: (AudioBuffer | undefined)[] = [];
  music = true;
  voice = true;
  volume = 0.85;
  running = false;
  position = 0;
  origin = 0;
  part = -1;
  next = 0;
  fallback = false;
  track?: AudioBufferSourceNode;
  bed?: AudioBufferSourceNode;
  mg?: GainNode;
  vg?: GainNode;
  fg?: GainNode;
  room?: ConvolverNode;
  noise?: AudioBuffer;
  pack = initial;
  time = () =>
    Math.min(
      60,
      this.position +
        (this.running ? (performance.now() - this.origin) / 1000 : 0),
    );
  async load(pack: typeof initial) {
    this.pack = pack;
    if (!window.AudioContext) return;
    this.ctx ??= new AudioContext();
    void this.ctx.resume();
    const decode = async (url: string) => {
      try {
        return await this.ctx!.decodeAudioData(
          await (await fetch(url)).arrayBuffer(),
        );
      } catch {
        return undefined;
      }
    };
    const results = await Promise.all(
      ["./score.mp3", ...pack.voices.map((v, i) => v || "./" + i + ".mp3")].map(
        decode,
      ),
    );
    this.song = results[0];
    this.tracks = results.slice(1);
    if (!this.mg) {
      const c = this.ctx;
      this.mg = c.createGain();
      this.vg = c.createGain();
      this.fg = c.createGain();
      this.mg.connect(c.destination);
      this.vg.connect(c.destination);
      this.fg.connect(c.destination);
      // white noise for the hit, and a 2.6 s decaying tail as a cinema-hall reverb
      const n = c.createBuffer(1, c.sampleRate, c.sampleRate);
      n.getChannelData(0).forEach((_, i, a) => (a[i] = Math.random() * 2 - 1));
      this.noise = n;
      const len = Math.floor(c.sampleRate * 2.6),
        ir = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++)
        ir.getChannelData(ch).forEach(
          (_, i, a) => (a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2)),
        );
      this.room = c.createConvolver();
      this.room.buffer = ir;
      const wet = c.createGain();
      wet.gain.value = 0.32;
      this.room.connect(wet).connect(this.fg);
    }
    this.mix();
  }
  mix() {
    if (this.mg)
      this.mg.gain.value = this.music
        ? this.volume * (this.voice ? 0.28 : 0.75)
        : 0;
    if (this.vg) this.vg.gain.value = this.voice ? this.volume : 0;
    if (this.fg) this.fg.gain.value = this.music ? this.volume * 0.5 : 0;
  }
  /** A deep cinematic impact: falling sub-bass, a punch and a filtered noise burst. */
  boom(power = 1) {
    const c = this.ctx;
    if (!c || !this.fg || !this.room || !this.noise) return;
    const t = c.currentTime + 0.01,
      bus = c.createGain();
    bus.gain.value = power;
    bus.connect(this.fg);
    bus.connect(this.room);
    const tone = (type: OscillatorType, f0: number, f1: number, peak: number, len: number) => {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + len * 0.7);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(bus);
      o.start(t);
      o.stop(t + len + 0.05);
    };
    tone("sine", 72, 30, 0.95, 2.2);
    tone("triangle", 150, 48, 0.4, 0.55);
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.noise;
    f.type = "lowpass";
    f.frequency.setValueAtTime(2400, t);
    f.frequency.exponentialRampToValueAtTime(160, t + 0.7);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    s.connect(f).connect(g).connect(bus);
    s.start(t);
    s.stop(t + 1);
  }
  audio(b: AudioBuffer | undefined, g: GainNode | undefined, offset: number) {
    if (!b || !this.ctx || !g || offset >= b.duration) return;
    const a = this.ctx.createBufferSource();
    a.buffer = b;
    a.connect(g);
    a.start(0, offset);
    return a;
  }
  tick() {
    let t = this.time(),
      i = Math.floor(t / 10);
    if (!this.running) return;
    // fire each hit once, only if we are on time for it (not after a long seek)
    while (this.next < hits.length && t >= hits[this.next]) {
      if (t - hits[this.next] < 0.25) this.boom(this.next === hits.length - 1 ? 0.8 : 1);
      this.next++;
    }
    if (i === this.part || i >= 6) return;
    this.part = i;
    this.track?.stop();
    window.speechSynthesis?.cancel();
    this.track = this.audio(this.tracks[i], this.vg, t % 10);
    this.fallback = !this.tracks[i];
    if (this.fallback && window.speechSynthesis && this.voice) {
      const u = new SpeechSynthesisUtterance(
        this.pack.config.script[i].slice(
          Math.floor((this.pack.config.script[i].length * (t % 10)) / 10),
        ),
      );
      u.lang = "th-TH";
      u.volume = this.volume;
      u.rate = 1.2;
      window.speechSynthesis.speak(u);
    }
  }
  seek(t: number, play = this.running) {
    this.bed?.stop();
    this.track?.stop();
    window.speechSynthesis?.cancel();
    this.part = -1;
    this.position = Math.max(0, Math.min(60, t));
    this.next = hits.findIndex((h) => h >= this.position - 0.001);
    if (this.next < 0) this.next = hits.length;
    this.origin = performance.now();
    this.running = play;
    if (play) {
      void this.ctx?.resume();
      this.bed = this.audio(this.song, this.mg, this.position);
      this.tick();
    }
  }
}
export const player = new Player();
