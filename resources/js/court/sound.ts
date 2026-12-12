// Small, local Web Audio cues. The first gesture unlocks audio on mobile Safari.
export type Cue =
    | "select"
    | "step"
    | "attack"
    | "hit"
    | "miss"
    | "block"
    | "skill"
    | "heal"
    | "turn"
    | "victory"
    | "loss"
    | "end";
let context: AudioContext | undefined;
let enabled = true;
export function unlockSound(on: boolean) {
    enabled = on;
    if (!on || !window.AudioContext) return;
    try {
        context ??= new AudioContext();
        if (context.state === "suspended") void context.resume().catch(() => {});
    } catch {
        // Browsers may disable Web Audio.
    }
}
export function sound(cue: Cue) {
    const ctx = context;
    if (!enabled || !ctx || ctx.state !== "running" || document.hidden) return;
    const now = ctx.currentTime;
    function note(
        hz: number,
        length: number,
        level: number,
        when = 0,
        end = hz,
        type: OscillatorType = "sine",
    ) {
        const start = now + when;
        const osc = ctx!.createOscillator();
        const gain = ctx!.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(hz, start);
        osc.frequency.exponentialRampToValueAtTime(end, start + length);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(level, start + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
        osc.connect(gain).connect(ctx!.destination);
        osc.start(start);
        osc.stop(start + length);
    }
    function rustle(length: number, hz: number, end: number, level: number) {
        const buffer = ctx!.createBuffer(1, Math.ceil(length * ctx!.sampleRate), ctx!.sampleRate);
        const samples = buffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++)
            samples[i] = (Math.random() * 2 - 1) * Math.sin((i / samples.length) * Math.PI);
        const noise = ctx!.createBufferSource();
        const filter = ctx!.createBiquadFilter();
        const gain = ctx!.createGain();
        noise.buffer = buffer;
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(hz, now);
        filter.frequency.exponentialRampToValueAtTime(end, now + length);
        gain.gain.value = level;
        noise.connect(filter).connect(gain).connect(ctx!.destination);
        noise.start(now);
    }
    const chords = {
        select: [660, 988],
        turn: [523, 784, 1046],
        end: [587, 392],
        skill: [784, 988, 1175, 1568],
        heal: [659, 880, 1318],
        victory: [392, 523, 659, 784, 1046, 1318],
        loss: [392, 330, 294, 196],
    };
    if (cue === "step") {
        note(350, 0.11, 0.095, 0, 115, "triangle");
        note(790, 0.055, 0.025, 0.005, 440);
        rustle(0.065, 960, 430, 0.06);
    } else if (cue === "attack" || cue === "miss") {
        rustle(0.18, cue === "miss" ? 2000 : 470, cue === "miss" ? 270 : 4100, 0.14);
    } else if (cue === "hit" || cue === "block") {
        note(230, 0.23, 0.16, 0, 46, "triangle");
        rustle(0.105, 2900, 450, 0.28);
        const ring = cue === "block" ? 0.7 : 0.28;
        [957, 1431, 2113, 3190].forEach((h, i) => note(h, ring, 0.05 / (i + 1)));
    } else {
        const short = cue === "select";
        chords[cue].forEach((hz, i) => {
            const when = i * (short ? 0.035 : cue === "turn" ? 0.06 : 0.1);
            note(hz, short ? 0.14 : 0.65, short ? 0.032 : 0.05, when);
            note(hz * 2.003, short ? 0.055 : 0.38, 0.012, when);
        });
    }
}
