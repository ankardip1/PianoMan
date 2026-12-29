(function (root) {
  'use strict';

  const staff = document.querySelector('#chord-staff');
  const keyboard = document.querySelector('#chord-keyboard');
  const caption = document.querySelector('#chord-keyboard-caption');
  const feedback = document.querySelector('#chord-feedback');
  const held = new Set();
  const svgNS = 'http://www.w3.org/2000/svg';
  let scale = 'C';
  let degree = 'I';
  let hand = 'right';
  let completed = false;

  function svg(tag, attributes, text) {
    const element = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function reset() {
    held.clear();
    completed = false;
    feedback.textContent = 'Play and hold the four notes together, or connect a MIDI piano.';
  }

  function drawStaff(chord) {
    staff.replaceChildren();
    const clef = chord.notes[0].clef;
    for (let y = 55; y <= 135; y += 20) {
      staff.append(svg('line', { x1: 65, x2: 535, y1: y, y2: y, stroke: '#bac9bc', 'stroke-width': 1.5 }));
    }
    staff.append(svg('text', {
      x: 90, y: clef === 'treble' ? 146 : 122, fill: '#344e3e',
      'font-size': clef === 'treble' ? 106 : 83, 'font-family': "'Segoe UI Symbol', 'Noto Music', serif"
    }, clef === 'treble' ? '𝄞' : '𝄢'));
    PianoNotes.keySignature(scale, clef).forEach(({ symbol, y }, index) => {
      staff.append(svg('text', {
        x: 155 + index * 20, y: y + (symbol === '♭' ? -7 : 0), fill: '#344e3e',
        'font-size': 38, 'font-family': "'Segoe UI Symbol', 'Noto Music', serif",
        'text-anchor': 'middle', 'dominant-baseline': 'central'
      }, symbol));
    });
    const ledgerLines = new Set(chord.notes.flatMap(note => PianoNotes.ledgerLines(note.y)));
    for (const y of ledgerLines) {
      staff.append(svg('line', { x1: 275, x2: 325, y1: y, y2: y, stroke: '#344e3e', 'stroke-width': 2 }));
    }
    for (const note of chord.notes) {
      staff.append(svg('ellipse', { cx: 300, cy: note.y, rx: 12, ry: 8, fill: '#fafcf9', stroke: '#344e3e', 'stroke-width': 3, transform: `rotate(-18 300 ${note.y})` }));
    }
    staff.setAttribute('aria-label', `${chord.name}, ${hand} hand, ${chord.notes.map(note => `${note.displayName}${note.octave}`).join(', ')}`);
  }

  function render() {
    const chord = PianoNotes.majorChord(scale, degree, hand);
    for (const button of document.querySelectorAll('.chord-choice')) {
      const option = PianoNotes.majorChord(scale, button.dataset.chord, hand);
      button.textContent = option.name;
      const active = button.dataset.chord === degree;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    for (const button of document.querySelectorAll('.chord-hand')) {
      const active = button.dataset.chordHand === hand;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    document.querySelector('#chord-clef').textContent = hand === 'right' ? 'TREBLE CLEF · RIGHT HAND' : 'BASS CLEF · LEFT HAND';
    document.querySelector('#chord-name').textContent = `${chord.name.toUpperCase()} · ${degree}`;
    document.querySelector('#chord-notes').textContent = chord.notes.map(note => `${note.displayName}${note.octave}`).join(' · ');
    document.querySelector('#chord-fingers').textContent = `Suggested fingers, lowest to highest: ${chord.notes.map(note => note.finger).join(' – ')}`;
    drawStaff(chord);
    PianoKeyboard.draw(keyboard, chord.notes, hand, caption, scale, held);
  }

  for (const button of document.querySelectorAll('.chord-choice')) {
    button.addEventListener('click', () => { degree = button.dataset.chord; reset(); render(); });
  }
  for (const button of document.querySelectorAll('.chord-hand')) {
    button.addEventListener('click', () => { hand = button.dataset.chordHand; reset(); render(); });
  }

  root.PianoChordGuide = {
    show(key) { scale = key; reset(); render(); },
    pause() { reset(); render(); },
    noteEvent(pitch, pressed) {
      if (pressed) held.add(pitch);
      else held.delete(pitch);
      const chord = PianoNotes.majorChord(scale, degree, hand);
      const expected = chord.notes.map(note => PianoNotes.midiNumber(note, scale));
      const extra = [...held].filter(number => !expected.includes(number));
      const count = expected.filter(number => held.has(number)).length;
      if (completed) {
        if (held.size === 0) {
          completed = false;
          feedback.textContent = 'Play the chord again when ready.';
        }
      } else if (extra.length) {
        feedback.textContent = `Release ${extra.map(PianoNotes.midiLabel).join(', ')} and hold the highlighted notes.`;
      } else if (count === expected.length) {
        completed = true;
        feedback.textContent = `Correct! ${chord.name}. Release the keys to try again.`;
      } else {
        feedback.textContent = `Holding ${count} of ${expected.length} notes. Play and hold all four together.`;
      }
      PianoKeyboard.draw(keyboard, chord.notes, hand, caption, scale, held);
    }
  };
})(globalThis);
