var ac,
  master,
  breeze,
  piano,
  echo,
  surf,
  beat = 0,
  at = 0,
  seaLevel,
  motor,
  motorLevel,
  enabled = false;
var playing = false;
function bus(level, output) {
  const g = ac.createGain();
  g.gain.value = level;
  g.connect(output);
  return g;
}
function audio(v) {
  if (!ac) {
    ac = new AudioContext();
    master = bus(0, ac.destination);
    piano = bus(0, master);
    let d = ac.createDelay();
    d.delayTime.value = 0.385;
    echo = bus(0.26, master);
    piano.connect(d).connect(echo).connect(d);
    let len = ac.sampleRate * 5,
      noise = ac.createBuffer(1, len, ac.sampleRate),
      a = noise.getChannelData(0);
    for (let i = 0; i < len; i++) a[i] = Math.random() * 2 - 1;
    breeze = noise;
    let source2 = ac.createBufferSource();
    assign(source2, { buffer: noise, loop: true });
    surf = ac.createBiquadFilter();
    surf.type = "lowpass";
    surf.frequency.value = 620;
    seaLevel = bus(0.12, master);
    source2.connect(surf).connect(seaLevel);
    source2.start();
    motor = ac.createOscillator();
    const tone = new Float32Array([0, 0.092, 0.52, 0.154, 0.391, 0.055, 0.12, 0.087, 0.11, 0.021, 0.057]);
    motor.setPeriodicWave(ac.createPeriodicWave(new Float32Array(tone.length), tone));
    motorLevel = bus(0, master);
    motor.connect(motorLevel);
    motor.start();
  }
  enabled = v;
  if (v) ac.resume();
  else motorLevel.gain.setTargetAtTime(0, ac.currentTime, 0.035);
  master.gain.setTargetAtTime(v ? 0.49 : 0, ac.currentTime, 0.089);
  $("#music").classList.toggle("solid", v);
  $("#music").setAttribute("aria-label", v ? "关闭声音" : "打开声音");
}
function sweepPitch(param, start, end, t, length) {
  param.setValueAtTime(start, t);
  param.exponentialRampToValueAtTime(end, t + length);
}
function envelope(source, output, t, peak, attack, length, stop, hold = 0, noise = null, end = 1e-5) {
  const gain = ac.createGain(),
    p = gain.gain;
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + attack);
  if (hold) p.setValueAtTime(peak, t + hold);
  p.exponentialRampToValueAtTime(end, t + length);
  source.connect(gain).connect(output);
  if (noise) noise.start(t, Math.random() * 3);
  else source.start(t);
  (noise || source).stop(stop);
}
function bird(f = 1200) {
  if (enabled)
    for (let j = 0; j < 3; j++) {
      const o = ac.createOscillator(),
        t = ac.currentTime + j * 0.153;
      sweepPitch(o.frequency, f * 0.61, f * (1.2 - j * 0.11), t, 0.118);
      envelope(o, master, t, 0.044, 0.041, 0.127, t + 0.14, 0, null, 1e-4);
    }
}
const keysVoice = [
  [1, 0.82, 2.9],
  [2.001, 0.24, 1.1],
  [3.005, 0.062, 0.55],
  [0.997, 0.25, 3.3]
];
function note(midi, v, t, output, kind) {
  const hz = 440 * 2 ** ((midi - 69) / 12);
  const attack = kind === "fog" ? 0.177 : kind === "bell" ? 0.012 : kind ? 0.0025 : 0.013;
  for (const [ratio, weight, d] of kind ? voices[kind] : keysVoice) {
    const o = ac.createOscillator(),
      f = ratio * hz;
    if (kind)
      sweepPitch(o.frequency, f * (kind === "drum" ? 1.48 : kind === "pluck" ? 1.027 : 1), f, t, 0.061);
    else o.frequency.value = f;
    envelope(
      o,
      output,
      t,
      v * weight,
      attack,
      d,
      t + d + (kind ? 0.021 : 0.03),
      kind === "fog" ? 0.807 : 0
    );
  }
}
function chime(notes = [76, 81], v = 0.087, step = 0.131, kind = "", delay = 0) {
  if (!enabled) return;
  const time2 = ac.currentTime + delay;
  notes.forEach((n, i) => {
    if (n == null) return;
    const t = time2 + i * step;
    note(n, v, t, master, voices[kind] && kind);
  });
}
function toggleRecord() {
  playing = !playing;
  if (playing) audio(true);
  piano.gain.setTargetAtTime(playing ? 0.83 : 0, ac.currentTime, 0.133);
  if (playing) at = ac.currentTime + 0.052;
}
function brush(freq, fall, gain, length, attack = 0.004, delay = 0, q = 1.6) {
  const now = ac.currentTime + delay,
    src = ac.createBufferSource(),
    shape = ac.createBiquadFilter();
  src.buffer = breeze;
  shape.type = "bandpass";
  shape.Q.value = q;
  sweepPitch(shape.frequency, freq, fall, now, length);
  src.connect(shape);
  envelope(shape, master, now, gain, attack, length, now + length + 0.014, 0, src);
}
function board(freq, gain, length, delay = 0) {
  const now = ac.currentTime + delay,
    o = ac.createOscillator();
  sweepPitch(o.frequency, freq, freq * 0.736, now, length);
  envelope(o, master, now, gain, 0.006, length, now + length + 0.01);
}
var lastLatch = -1,
  lastStep = -1;
function latch(glass4, opening, volume2) {
  if (!enabled || volume2 < 0.04 || ac.currentTime - lastLatch < 0.124) return;
  lastLatch = ac.currentTime;
  const v = volume2 * (opening ? 1 : 0.58);
  brush(glass4 ? 2800 : 1650, 680, 0.368 * v, 0.119);
  board(glass4 ? 682 : 253, 0.061 * v, 0.156, 0.023);
  if (opening) brush(glass4 ? 840 : 488, 276, 0.114 * v, 0.46, 0.068, 0.029, 3.4);
  else board(glass4 ? 438 : 169, 0.048 * v, 0.187, 0.047);
}
function rush(delay) {
  if (!enabled) return;
  brush(520, 1530, 0.161, 0.475, 0.21, max(0, delay - 0.167), 0.78);
  brush(410, 116, 0.19, 0.677, 0.131, delay, 0.671);
}
function tread(amount = 1, wet = false) {
  if (!enabled || ac.currentTime - lastStep < 0.102) return;
  lastStep = ac.currentTime;
  const f = 137 + Math.random() * 31;
  brush(wet ? 2115 : 773, wet ? 639 : 226, amount * 0.134, wet ? 0.499 : 0.23, 0.01);
  if (!wet) board(f, 0.049 * amount, 0.19);
  brush(wet ? 680 : 1475, wet ? 1957 : 351, amount * 0.061, wet ? 0.568 : 0.193, 0.04, 0.039);
}
const chords = [
  [43, 50, 59, 62],
  [38, 45, 54, 57],
  [40, 47, 55, 59],
  [36, 43, 52, 55]
];
const mel = [
  [74, 71, 69, 67],
  [66, 69, 74, 76],
  [71, 67, 76, 74],
  [72, 71, 69, 67],
  [79, 78, 74, 71],
  [69, 71, 74, 76],
  [79, 76, 74, 71],
  [69, 67, 62, 67]
];
var indoor = 0;
function audioTick(t, p, speed = 0) {
  if (!enabled) return;
  let shelter = p.room ? 1 : 0;
  if (p.room)
    for (const f of p.room.ports) {
      if (f.open > 0) {
        const exposure = min(1, 2.372 / (0.68 + p.p.distanceTo(f.world)));
        shelter = min(shelter, 1 - 0.783 * f.open * exposure);
      }
    }
  indoor += (shelter - indoor) * 0.087;
  const wind = min(450, hypot(p.v.x, p.v.z) * 19 + max(0, -p.v.y - 4) * 23);
  surf.frequency.value = (460 + 152 * sin(t * 0.781) + wind) * (1 - 0.569 * indoor);
  seaLevel.gain.value = (0.132 + 0.052 * sin(t * 1.07)) * (p.wet ? 1.2 : 0.74 - 0.51 * indoor);
  const rpm = min(1, speed / 8.167);
  if (p.helm || motorLevel.gain.value > 1e-5) {
    const idle = 0.52 * sin(t * 13.47) + 0.28 * sin(t * 5.123);
    motor.frequency.setTargetAtTime(25.1 + rpm * 31 + idle, ac.currentTime, 0.106);
    motorLevel.gain.setTargetAtTime(p.helm ? 0.026 + 0.029 * rpm : 0, ac.currentTime, 0.107);
  }
  if (!playing) return;
  if (at < ac.currentTime - 0.5) at = ac.currentTime;
  while (at < ac.currentTime + 0.2) {
    let j = beat % 8,
      k = floor(beat / 8) % 8;
    note(chords[k % 4][[0, 1, 2, 3, 1, 2, 3, 2][j]], 0.098, at, piano);
    if (j % 2 === 0) note(mel[k][j / 2], 0.139, at, piano);
    at += 0.416667;
    beat++;
  }
}
