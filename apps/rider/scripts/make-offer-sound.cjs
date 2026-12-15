// Makes assets/offer.wav (run from apps/rider: node scripts/make-offer-sound.cjs): Momu's own offer chime (three rising notes, played twice).
const fs = require('fs');
const rate = 22050;
const notes = [659.25, 880, 1318.5]; // E5, A5, E6
const noteLen = 0.16, gap = 0.03, pause = 0.25;
const seq = [];
for (let rep = 0; rep < 2; rep++) {
  notes.forEach((f, i) => seq.push({ f, len: i === notes.length - 1 ? 0.32 : noteLen }));
  seq.push({ f: 0, len: pause });
}
const total = seq.reduce((t, n) => t + n.len + gap, 0);
const samples = new Int16Array(Math.ceil(total * rate));
let pos = 0;
for (const n of seq) {
  const count = Math.floor(n.len * rate);
  for (let i = 0; i < count && n.f; i++) {
    const t = i / rate;
    const env = Math.min(1, t / 0.008) * Math.exp(-t * 7); // quick attack, bell-like fade
    const v = Math.sin(2 * Math.PI * n.f * t) + 0.35 * Math.sin(2 * Math.PI * n.f * 2 * t) + 0.15 * Math.sin(2 * Math.PI * n.f * 3 * t);
    samples[pos + i] = Math.round(Math.max(-1, Math.min(1, v * env * 0.6)) * 32767);
  }
  pos += count + Math.floor(gap * rate);
}
const data = Buffer.from(samples.buffer);
const h = Buffer.alloc(44);
h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
h.write('data', 36); h.writeUInt32LE(data.length, 40);
fs.writeFileSync('assets/offer.wav', Buffer.concat([h, data]));
console.log('assets/offer.wav', ((44 + data.length) / 1024).toFixed(0), 'KB,', total.toFixed(2), 's');
