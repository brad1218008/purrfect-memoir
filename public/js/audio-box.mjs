// Polyphonic Web Audio Music Box & Tactile Sound Effects Engine
// 100% Copyright-Free (Public Domain 1893 Happy Birthday + Original Starlight Waltz, synthesized live with zero external MP3s)

const NOTE_FREQ = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, Bb5: 932.33, C6: 1046.50
};

// Public Domain (1893, Patty & Mildred Hill): Warm music-box arrangement of Happy Birthday in F Major
const HAPPY_BIRTHDAY_SCORE = [
  ["C5", null, 0.75], ["C5", null, 0.25], ["D5", "F4", 1.0], ["C5", "A4", 1.0], ["F5", "A4", 1.0], ["E5", "G4", 2.0],
  ["C5", null, 0.75], ["C5", null, 0.25], ["D5", "G4", 1.0], ["C5", "Bb4", 1.0], ["G5", "Bb4", 1.0], ["F5", "A4", 2.0],
  ["C5", null, 0.75], ["C5", null, 0.25], ["C6", "F4", 1.0], ["A5", "C5", 1.0], ["F5", "A4", 1.0], ["E5", "Bb4", 1.0], ["D5", "G4", 2.0],
  ["Bb5", null, 0.75], ["Bb5", null, 0.25], ["A5", "C5", 1.0], ["F5", "A4", 1.0], ["G5", "Bb4", 1.0], ["F5", "A4", 2.5],
  [null, "C5", 1.0]
];

// 100% Original 3/4 Starlight Music Box Waltz
const STARLIGHT_WALTZ_SCORE = [
  ["A5", "F4", 1.5], ["G5", null, 0.5], ["F5", "C5", 1.0],
  ["E5", "G4", 2.0], ["D5", "Bb4", 1.0],
  ["C5", "A4", 1.5], ["D5", null, 0.5], ["F5", "C5", 1.0],
  ["G5", "Bb4", 2.0], ["F5", "A4", 1.0],
  ["A5", "D4", 1.5], ["C6", "A4", 0.5], ["A5", "F4", 1.0],
  ["G5", "C4", 2.0], ["E5", "G4", 1.0],
  ["F5", "F4", 2.5], [null, "C5", 1.0]
];

// Build a tiny 40ms silent PCM WAV data URI to switch iOS Safari / WebView out of hardware Silent-Switch mute mode
let iosMediaSessionUnlocked = false;
function unlockIosSilentSwitchPlayback() {
  try {
    if (typeof navigator !== "undefined" && navigator.audioSession) {
      navigator.audioSession.type = "playback";
    }
  } catch (_) {}

  if (iosMediaSessionUnlocked || typeof document === "undefined") return;
  iosMediaSessionUnlocked = true;

  try {
    const sampleRate = 8000;
    const numSamples = 320;
    const buf = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buf);
    const writeStr = (off, s) => {
      for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, numSamples * 2, true);

    let bin = "";
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const audioEl = document.createElement("audio");
    audioEl.setAttribute("playsinline", "");
    audioEl.setAttribute("webkit-playsinline", "");
    audioEl.volume = 0.01;
    audioEl.src = `data:audio/wav;base64,${btoa(bin)}`;
    const p = audioEl.play();
    if (p && typeof p.catch === "function") p.catch(() => {});
  } catch (_) {}
}

let sharedCtx = null;
let sharedMasterGain = null;

function getOrCreateSharedAudio() {
  if (!sharedCtx && typeof window !== "undefined") {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    sharedCtx = new AudioCtx();

    const compressor = sharedCtx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.2;

    sharedMasterGain = sharedCtx.createGain();
    sharedMasterGain.gain.value = 0.58;
    sharedMasterGain.connect(compressor);
    compressor.connect(sharedCtx.destination);
  }
  if (sharedCtx && sharedCtx.state !== "running") {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function createMusicBox() {
  let isPlaying = false;
  let isMuted = false;
  let duckedForVideo = false;
  let currentStyle = "music-box";
  let loopTimer = null;
  let stepIndex = 0;

  function unlockFromGesture() {
    unlockIosSilentSwitchPlayback();
    const audio = getOrCreateSharedAudio();
    if (!audio) return;
    try {
      if (audio.state !== "running") {
        audio.resume().catch(() => {});
      }
      // Play a 1-sample silent buffer synchronously inside user tap to unlock iOS WebKit AudioContext
      const silentBuf = audio.createBuffer(1, 1, 22050);
      const src = audio.createBufferSource();
      src.buffer = silentBuf;
      src.connect(audio.destination);
      src.start(0);
    } catch (_) {}
  }

  function scheduleNoteOnRunningContext(freq, durationSec, volume, delaySec) {
    const audio = getOrCreateSharedAudio();
    if (!audio || !sharedMasterGain || isMuted) return;

    const fire = () => {
      if (isMuted) return;
      const now = audio.currentTime + delaySec;

      // 1. Warm fundamental sine
      const osc1 = audio.createOscillator();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(freq, now);

      // 2. Octave celesta body (2x, projects clearly on phone speakers)
      const osc2 = audio.createOscillator();
      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(freq * 2, now);

      // 3. Delicate metallic tine chime sparkle (3x)
      const osc3 = audio.createOscillator();
      osc3.type = "sine";
      osc3.frequency.setValueAtTime(freq * 3, now);

      const env1 = audio.createGain();
      env1.gain.setValueAtTime(0.0001, now);
      env1.gain.exponentialRampToValueAtTime(volume, now + 0.012);
      env1.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);

      const env2 = audio.createGain();
      env2.gain.setValueAtTime(0.0001, now);
      env2.gain.exponentialRampToValueAtTime(volume * 0.34, now + 0.008);
      env2.gain.exponentialRampToValueAtTime(0.0001, now + durationSec * 0.55);

      const env3 = audio.createGain();
      env3.gain.setValueAtTime(0.0001, now);
      env3.gain.exponentialRampToValueAtTime(volume * 0.12, now + 0.005);
      env3.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(0.28, durationSec * 0.25));

      osc1.connect(env1);
      osc2.connect(env2);
      osc3.connect(env3);
      env1.connect(sharedMasterGain);
      env2.connect(sharedMasterGain);
      env3.connect(sharedMasterGain);

      osc1.start(now);
      osc2.start(now);
      osc3.start(now);
      osc1.stop(now + durationSec + 0.05);
      osc2.stop(now + durationSec * 0.6 + 0.05);
      osc3.stop(now + 0.35);
    };

    if (audio.state === "running") {
      fire();
    } else {
      audio.resume().then(fire).catch(() => {});
    }
  }

  function pluckTine(freq, durationSec = 1.4, volume = 0.3, delaySec = 0) {
    scheduleNoteOnRunningContext(freq, durationSec, volume, delaySec);
  }

  function scheduleNextNote() {
    if (!isPlaying || currentStyle === "silent") return;
    const score = currentStyle === "starlight-waltz" ? STARLIGHT_WALTZ_SCORE : HAPPY_BIRTHDAY_SCORE;
    const beatMs = currentStyle === "starlight-waltz" ? 480 : 520;

    const [melody, harmony, beats] = score[stepIndex % score.length];
    stepIndex = (stepIndex + 1) % score.length;

    if (!isMuted && !duckedForVideo) {
      if (melody && NOTE_FREQ[melody]) {
        pluckTine(NOTE_FREQ[melody], Math.max(1.2, beats * 0.9), 0.32, 0);
      }
      if (harmony && NOTE_FREQ[harmony]) {
        pluckTine(NOTE_FREQ[harmony], Math.max(1.5, beats * 1.1), 0.16, 0.03);
      }
    }

    loopTimer = setTimeout(scheduleNextNote, beats * beatMs);
  }

  function start(style = "music-box") {
    currentStyle = style || "music-box";
    if (currentStyle === "silent") {
      stop();
      return;
    }
    unlockIosSilentSwitchPlayback();
    getOrCreateSharedAudio();
    if (isPlaying) return;
    isPlaying = true;
    stepIndex = 0;
    scheduleNextNote();
  }

  function stop() {
    isPlaying = false;
    if (loopTimer) {
      clearTimeout(loopTimer);
      loopTimer = null;
    }
  }

  function toggleMute() {
    unlockFromGesture();
    isMuted = !isMuted;
    if (!isMuted && !isPlaying && currentStyle !== "silent") {
      start(currentStyle);
    }
    return isMuted;
  }

  function pauseForVideo() {
    duckedForVideo = true;
  }

  function resumeAfterVideo() {
    duckedForVideo = false;
  }

  // Tactile UI sound effects
  function playSealOpen() {
    if (isMuted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => pluckTine(f, 1.1, 0.24, i * 0.075));
  }

  function playCandleWish() {
    if (isMuted) return;
    const notes = [698.46, 880.0, 1046.5, 1396.91];
    notes.forEach((f, i) => pluckTine(f, 1.3, 0.22, i * 0.09));
  }

  function playCatPurrBell() {
    if (isMuted) return;
    pluckTine(880.0, 0.7, 0.22, 0);
    pluckTine(1046.5, 0.9, 0.24, 0.11);
  }

  function playGiftReveal() {
    if (isMuted) return;
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    fanfare.forEach((f, i) => pluckTine(f, 1.5, 0.28, i * 0.08));
  }

  return {
    unlockFromGesture,
    start,
    stop,
    toggleMute,
    pauseForVideo,
    resumeAfterVideo,
    playSealOpen,
    playCandleWish,
    playCatPurrBell,
    playGiftReveal,
    get isMuted() {
      return isMuted;
    },
    get style() {
      return currentStyle;
    }
  };
}
