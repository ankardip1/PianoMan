const test = require('node:test');
const assert = require('node:assert/strict');
const { makeNote, nextNote, ledgerLines, noteName, keySignature, createTimingStats, guidedScale, guidedScaleRun, majorChord, midiNumber, midiNoteEvent, midiLabel } = require('../music.js');

test('treble and bass positions correspond to the correct notes', () => {
  assert.deepEqual(makeNote('treble', 30), { clef: 'treble', index: 30, name: 'E', octave: 4, y: 135 });
  assert.deepEqual(makeNote('treble', 28), { clef: 'treble', index: 28, name: 'C', octave: 4, y: 155 });
  assert.deepEqual(makeNote('bass', 18), { clef: 'bass', index: 18, name: 'G', octave: 2, y: 135 });
  assert.deepEqual(makeNote('bass', 28), { clef: 'bass', index: 28, name: 'C', octave: 4, y: 35 });
});

test('ledger lines appear on and beyond the first ledger line', () => {
  assert.deepEqual(ledgerLines(145), []);
  assert.deepEqual(ledgerLines(155), [155]);
  assert.deepEqual(ledgerLines(165), [155]);
  assert.deepEqual(ledgerLines(15), [35, 15]);
});

test('new notes respect the selected clef and avoid the previous note', () => {
  const first = nextNote('treble', null, () => 0);
  assert.equal(first.index, 28);
  const next = nextNote('treble', first, () => 0);
  assert.equal(next.index, 29);
  assert.equal(nextNote('bass', first, () => 0).clef, 'bass');
  assert.equal(nextNote('both', null, () => 0.999).clef, 'bass');
  assert.throws(() => nextNote('unknown', null), RangeError);
});

test('random scale notes cover both octaves without repeating the previous note', () => {
  for (const [clef, low, high] of [['treble', 28, 42], ['bass', 14, 28]]) {
    const first = nextNote(clef, null, () => 0, true);
    assert.equal(first.index, low);
    assert.equal(nextNote(clef, null, () => 0.999, true).index, high);
    assert.equal(nextNote(clef, first, () => 0, true).index, low + 1);
  }
  assert.equal(nextNote('both', null, () => 0, true).clef, 'treble');
  assert.equal(nextNote('both', null, () => 0.999, true).clef, 'bass');
});

test('major scales apply their key signatures to note names in every octave', () => {
  const letters = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  assert.deepEqual(letters.map(letter => noteName(letter, 'C')), ['C', 'D', 'E', 'F', 'G', 'A', 'B']);
  assert.deepEqual(letters.map(letter => noteName(letter, 'D')), ['C♯', 'D', 'E', 'F♯', 'G', 'A', 'B']);
  assert.deepEqual(letters.map(letter => noteName(letter, 'Bb')), ['C', 'D', 'E♭', 'F', 'G', 'A', 'B♭']);
  assert.throws(() => noteName('C', 'unknown'), RangeError);
});

test('key signatures place sharps and flats on the correct staff positions', () => {
  assert.deepEqual(keySignature('C', 'treble'), []);
  assert.deepEqual(keySignature('D', 'treble'), [{ symbol: '♯', y: 55 }, { symbol: '♯', y: 85 }]);
  assert.deepEqual(keySignature('D', 'bass'), [{ symbol: '♯', y: 75 }, { symbol: '♯', y: 105 }]);
  assert.deepEqual(keySignature('Bb', 'treble'), [{ symbol: '♭', y: 95 }, { symbol: '♭', y: 65 }]);
  assert.deepEqual(keySignature('Bb', 'bass'), [{ symbol: '♭', y: 115 }, { symbol: '♭', y: 85 }]);
});

test('response timing favors slower positions, isolates contexts, and resets', () => {
  const stats = createTimingStats();
  const slow = makeNote('treble', 28);
  const fast = makeNote('treble', 29);
  assert.equal(stats.weight(slow, 'notes'), 2);
  stats.record(slow, 'notes', 10000);
  stats.record(fast, 'notes', 1000);
  assert.equal(stats.weight(slow, 'notes'), 3);
  assert.equal(stats.weight(fast, 'notes'), 1.2);
  assert.equal(stats.weight(slow, 'scale:C'), 2);
  stats.record(slow, 'notes', 100000);
  assert.equal(stats.weight(slow, 'notes'), 5);
  stats.reset();
  assert.equal(stats.weight(slow, 'notes'), 2);
});

test('weighted selection favors slower notes while avoiding immediate repeats', () => {
  const slow = makeNote('treble', 28);
  const weight = note => note.index === slow.index ? 100 : 1;
  assert.equal(nextNote('treble', null, () => 0.5, false, weight).index, slow.index);
  assert.notEqual(nextNote('treble', slow, () => 0, false, weight).index, slow.index);
  assert.throws(() => nextNote('treble', null, () => 0, false, () => 0), RangeError);
});

test('guided major scales have correct notes and fingerings for both hands and directions', () => {
  const cases = [
    ['C', ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'], [1, 2, 3, 1, 2, 3, 4, 5], [5, 4, 3, 2, 1, 3, 2, 1]],
    ['D', ['D', 'E', 'F♯', 'G', 'A', 'B', 'C♯', 'D'], [1, 2, 3, 1, 2, 3, 4, 5], [5, 4, 3, 2, 1, 3, 2, 1]],
    ['Bb', ['B♭', 'C', 'D', 'E♭', 'F', 'G', 'A', 'B♭'], [2, 1, 2, 3, 1, 2, 3, 4], [3, 2, 1, 4, 3, 2, 1, 3]]
  ];
  for (const [key, names, right, left] of cases) {
    for (const [hand, fingers, clef] of [['right', right, 'treble'], ['left', left, 'bass']]) {
      const up = guidedScale(key, hand, 'up');
      assert.deepEqual(up.map(note => note.displayName), names);
      assert.deepEqual(up.map(note => note.finger), fingers);
      assert.ok(up.every(note => note.clef === clef));
      assert.equal(up[7].index - up[0].index, 7);
      assert.deepEqual(guidedScale(key, hand, 'down'), [...up].reverse());
    }
  }
  assert.throws(() => guidedScale('C', 'both', 'up'), RangeError);
  assert.throws(() => guidedScale('C', 'right', 'sideways'), RangeError);
});

test('guided scale runs ascend and descend without repeating the top note', () => {
  for (const key of ['C', 'D', 'Bb']) {
    for (const hand of ['right', 'left']) {
      const up = guidedScale(key, hand, 'up');
      const run = guidedScaleRun(key, hand);
      assert.equal(run.length, 15);
      assert.deepEqual(run, up.concat(up.slice(0, -1).reverse()));
      assert.equal(run[7].index - run[8].index, 1);
      assert.equal(run[0].index, run[14].index);
    }
  }
});

test('MIDI pitches include octave and key signature accidentals', () => {
  assert.equal(midiNumber(makeNote('treble', 28)), 60);
  assert.equal(midiNumber(makeNote('bass', 14)), 36);
  assert.equal(midiNumber(makeNote('treble', 31), 'D'), 66);
  assert.equal(midiNumber(makeNote('treble', 28), 'D'), 61);
  assert.equal(midiNumber(makeNote('treble', 34), 'Bb'), 70);
  assert.equal(midiNumber(makeNote('treble', 30), 'Bb'), 63);
  assert.equal(midiLabel(60), 'C4');
  assert.equal(midiLabel(70), 'A♯4');
  assert.throws(() => midiNumber({ name: 'C', octave: 10 }), RangeError);
});

test('primary major chords span an octave with correct notes and fingerings for both hands', () => {
  const expected = {
    C: [['C', 'E', 'G', 'C'], ['F', 'A', 'C', 'F'], ['G', 'B', 'D', 'G']],
    D: [['D', 'F♯', 'A', 'D'], ['G', 'B', 'D', 'G'], ['A', 'C♯', 'E', 'A']],
    Bb: [['B♭', 'D', 'F', 'B♭'], ['E♭', 'G', 'B♭', 'E♭'], ['F', 'A', 'C', 'F']]
  };
  for (const [key, chords] of Object.entries(expected)) {
    ['I', 'IV', 'V'].forEach((degree, index) => {
      for (const [hand, fingers] of [['right', [1, 2, 3, 5]], ['left', [5, 3, 2, 1]]]) {
        const chord = majorChord(key, degree, hand);
        assert.deepEqual(chord.notes.map(note => note.displayName), chords[index]);
        assert.deepEqual(chord.notes.map(note => note.finger), fingers);
        assert.equal(chord.notes[0].clef, hand === 'right' ? 'treble' : 'bass');
        const pitches = chord.notes.map(note => midiNumber(note, key));
        assert.equal(pitches[1] - pitches[0], 4);
        assert.equal(pitches[2] - pitches[1], 3);
        assert.equal(pitches[3] - pitches[0], 12);
      }
    });
  }
  assert.throws(() => majorChord('C', 'ii', 'right'), RangeError);
  assert.throws(() => majorChord('C', 'I', 'both'), RangeError);
});

test('MIDI note events distinguish releases and ignore non-note messages', () => {
  assert.deepEqual(midiNoteEvent([0x90, 60, 127]), { pitch: 60, pressed: true });
  assert.deepEqual(midiNoteEvent([0x9f, 36, 1]), { pitch: 36, pressed: true });
  assert.deepEqual(midiNoteEvent([0x9f, 60, 0]), { pitch: 60, pressed: false });
  assert.deepEqual(midiNoteEvent([0x80, 60, 64]), { pitch: 60, pressed: false });
  assert.equal(midiNoteEvent([0xb0, 64, 127]), null);
  assert.equal(midiNoteEvent([0x90, 128, 1]), null);
  assert.equal(midiNoteEvent([0x90]), null);
});
