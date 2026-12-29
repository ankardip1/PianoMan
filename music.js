(function (root) {
  'use strict';

  const letters = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const ranges = {
    treble: { min: 28, max: 42, randomMin: 28, randomMax: 39, topLine: 38 },
    bass: { min: 14, max: 28, randomMin: 16, randomMax: 28, topLine: 26 }
  };
  const scales = {
    C: { label: 'C major', accidentals: {}, signature: [] },
    D: { label: 'D major', accidentals: { F: '♯', C: '♯' }, signature: [
      { symbol: '♯', treble: 38, bass: 24 },
      { symbol: '♯', treble: 35, bass: 21 }
    ] },
    Bb: { label: 'B♭ major', accidentals: { B: '♭', E: '♭' }, signature: [
      { symbol: '♭', treble: 34, bass: 20 },
      { symbol: '♭', treble: 37, bass: 23 }
    ] }
  };

  function getScale(key) {
    if (!Object.hasOwn(scales, key)) throw new RangeError('Unknown scale.');
    return scales[key];
  }

  function noteName(letter, key) {
    const scale = getScale(key);
    if (!letters.includes(letter)) throw new RangeError('Unknown note.');
    return letter + (scale.accidentals[letter] || '');
  }

  function midiNumber(note, key = 'C') {
    const semitones = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const name = noteName(note.name, key);
    if (!Number.isInteger(note.octave)) throw new RangeError('Invalid octave.');
    const accidental = name.endsWith('♯') ? 1 : name.endsWith('♭') ? -1 : 0;
    const number = (note.octave + 1) * 12 + semitones[note.name] + accidental;
    if (number < 0 || number > 127) throw new RangeError('Note is outside MIDI range.');
    return number;
  }

  function midiNoteEvent(data) {
    if (!data || data.length < 3) return null;
    const [status, pitch, velocity] = data;
    if (!Number.isInteger(status) || !Number.isInteger(pitch) || pitch < 0 || pitch > 127 ||
        !Number.isInteger(velocity) || velocity < 0 || velocity > 127) return null;
    if (status >= 0x90 && status <= 0x9f) return { pitch, pressed: velocity > 0 };
    if (status >= 0x80 && status <= 0x8f) return { pitch, pressed: false };
    return null;
  }

  function midiLabel(number) {
    if (!Number.isInteger(number) || number < 0 || number > 127) throw new RangeError('Invalid MIDI note.');
    const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
    return `${names[number % 12]}${Math.floor(number / 12) - 1}`;
  }

  function keySignature(key, clef) {
    const scale = getScale(key);
    if (!ranges[clef]) throw new RangeError('Unknown clef.');
    return scale.signature.map(({ symbol, ...positions }) => ({
      symbol,
      y: makeNote(clef, positions[clef]).y
    }));
  }

  function guidedScale(key, hand, direction) {
    getScale(key);
    if (!['right', 'left'].includes(hand) || !['up', 'down'].includes(direction)) {
      throw new RangeError('Invalid hand or direction.');
    }
    const starts = { C: 0, D: 1, Bb: 6 };
    const fingers = {
      C: { right: [1, 2, 3, 1, 2, 3, 4, 5], left: [5, 4, 3, 2, 1, 3, 2, 1] },
      D: { right: [1, 2, 3, 1, 2, 3, 4, 5], left: [5, 4, 3, 2, 1, 3, 2, 1] },
      Bb: { right: [2, 1, 2, 3, 1, 2, 3, 4], left: [3, 2, 1, 4, 3, 2, 1, 3] }
    };
    const clef = hand === 'right' ? 'treble' : 'bass';
    const start = (hand === 'right' ? 28 : 14) + starts[key];
    const notes = fingers[key][hand].map((finger, index) => {
      const note = makeNote(clef, start + index);
      return { ...note, displayName: noteName(note.name, key), finger };
    });
    return direction === 'up' ? notes : notes.reverse();
  }

  function guidedScaleRun(key, hand) {
    const ascending = guidedScale(key, hand, 'up');
    return ascending.concat(ascending.slice(0, -1).reverse());
  }

  function majorChord(key, degree, hand) {
    const offsets = { I: 0, IV: 3, V: 4 };
    if (!Object.hasOwn(offsets, degree)) throw new RangeError('Unknown chord degree.');
    const scaleNotes = guidedScale(key, hand, 'up');
    const start = scaleNotes[0].index + offsets[degree];
    const clef = scaleNotes[0].clef;
    const fingers = hand === 'right' ? [1, 2, 3, 5] : [5, 3, 2, 1];
    const notes = [0, 2, 4, 7].map((offset, index) => {
      const note = noteAt(clef, start + offset);
      return { ...note, displayName: noteName(note.name, key), finger: fingers[index] };
    });
    return { name: `${notes[0].displayName} major`, degree, notes };
  }

  function makeNote(clef, index) {
    if (!ranges[clef] || !Number.isInteger(index) || index < ranges[clef].min || index > ranges[clef].max) {
      throw new RangeError('Note is outside the supported clef range.');
    }
    return noteAt(clef, index);
  }

  function noteAt(clef, index) {
    return {
      clef,
      index,
      name: letters[index % 7],
      octave: Math.floor(index / 7),
      y: 55 + (ranges[clef].topLine - index) * 10
    };
  }

  function nextNote(selection, previous, random = Math.random, fullRange = false, weight = () => 1) {
    const clefs = selection === 'both' ? ['treble', 'bass'] : [selection];
    if (clefs.some(clef => !ranges[clef])) throw new RangeError('Unknown clef.');
    const options = [];
    for (const clef of clefs) {
      const min = fullRange ? ranges[clef].min : ranges[clef].randomMin;
      const max = fullRange ? ranges[clef].max : ranges[clef].randomMax;
      for (let index = min; index <= max; index++) {
        if (!previous || previous.clef !== clef || previous.index !== index) options.push(makeNote(clef, index));
      }
    }
    const weights = options.map(option => {
      const value = weight(option);
      if (!Number.isFinite(value) || value <= 0) throw new RangeError('Note weights must be positive and finite.');
      return value;
    });
    const total = weights.reduce((sum, value) => sum + value, 0);
    let choice = random() * total;
    for (let i = 0; i < options.length; i++) {
      choice -= weights[i];
      if (choice < 0) return options[i];
    }
    return options[options.length - 1];
  }

  function createTimingStats() {
    const timings = new Map();
    const key = (note, context) => `${context}:${note.clef}:${note.index}`;
    return {
      record(note, context, elapsedMs) {
        if (!Number.isFinite(elapsedMs) || elapsedMs < 0) throw new RangeError('Invalid response time.');
        const id = key(note, context);
        const entry = timings.get(id) || { total: 0, count: 0 };
        entry.total += Math.min(elapsedMs, 30000);
        entry.count++;
        timings.set(id, entry);
      },
      weight(note, context) {
        const entry = timings.get(key(note, context));
        return entry ? 1 + Math.min(entry.total / entry.count / 5000, 4) : 2;
      },
      reset() { timings.clear(); }
    };
  }

  function ledgerLines(y) {
    const lines = [];
    for (let line = 35; line >= y; line -= 20) lines.push(line);
    for (let line = 155; line <= y; line += 20) lines.push(line);
    return lines;
  }

  const api = { makeNote, nextNote, ledgerLines, getScale, noteName, keySignature, createTimingStats, guidedScale, guidedScaleRun, majorChord, midiNumber, midiNoteEvent, midiLabel };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PianoNotes = api;
})(globalThis);
