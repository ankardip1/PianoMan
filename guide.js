(function (root) {
  'use strict';

  const svgNS = 'http://www.w3.org/2000/svg';
  const staff = document.querySelector('#guide-staff');
  const secondStaff = document.querySelector('#guide-staff-second');
  const keyboard = document.querySelector('#piano-keyboard');
  const secondKeyboard = document.querySelector('#piano-keyboard-second');
  const previous = document.querySelector('#guide-previous');
  const next = document.querySelector('#guide-next');
  let scale = 'C';
  let hand = 'right';
  let position = 0;
  let completed = false;
  const playedHands = new Set();
  const midiFeedback = document.querySelector('#guide-midi-feedback');

  function resetPlayback() {
    completed = false;
    playedHands.clear();
    midiFeedback.textContent = '';
  }

  function svg(tag, attributes, text) {
    const element = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function drawStaff(staff, notes, currentIndex, phase, staffHand) {
    staff.replaceChildren();
    const clef = notes[0].clef;
    staff.append(svg('rect', { x: 208 + currentIndex * 43, y: 1, width: 35, height: 204, rx: 12, fill: '#e8f1e7' }));
    for (let y = 55; y <= 135; y += 20) {
      staff.append(svg('line', { x1: 40, x2: 570, y1: y, y2: y, stroke: '#bac9bc', 'stroke-width': 1.5 }));
    }
    staff.append(svg('text', {
      x: 63, y: clef === 'treble' ? 146 : 122, fill: '#344e3e',
      'font-size': clef === 'treble' ? 106 : 83, 'font-family': "'Segoe UI Symbol', 'Noto Music', serif"
    }, clef === 'treble' ? '𝄞' : '𝄢'));
    PianoNotes.keySignature(scale, clef).forEach(({ symbol, y }, index) => {
      staff.append(svg('text', {
        x: 128 + index * 20, y: y + (symbol === '♭' ? -7 : 0), fill: '#344e3e',
        'font-size': 38, 'font-family': "'Segoe UI Symbol', 'Noto Music', serif",
        'text-anchor': 'middle', 'dominant-baseline': 'central'
      }, symbol));
    });
    notes.forEach((note, index) => {
      const x = 225 + index * 43;
      const color = index === currentIndex ? '#3d8250' : '#344e3e';
      for (const y of PianoNotes.ledgerLines(note.y)) {
        staff.append(svg('line', { x1: x - 18, x2: x + 18, y1: y, y2: y, stroke: color, 'stroke-width': 2 }));
      }
      const stemUp = note.y >= 95;
      staff.append(svg('line', {
        x1: x + (stemUp ? 9 : -9), x2: x + (stemUp ? 9 : -9),
        y1: note.y, y2: note.y + (stemUp ? -58 : 58), stroke: color, 'stroke-width': 2.5
      }));
      staff.append(svg('ellipse', { cx: x, cy: note.y, rx: 11, ry: 7.5, fill: color, transform: `rotate(-18 ${x} ${note.y})` }));
      staff.append(svg('text', { x, y: 230, fill: color, 'text-anchor': 'middle', 'font-size': 18, 'font-family': 'sans-serif' }, String(note.finger)));
    });
    staff.setAttribute('aria-label', `${PianoNotes.getScale(scale).label}, ${staffHand} hand, ${phase}, note ${position + 1} of 15. Finger numbers appear below the staff.`);
  }

  function render() {
    const ascending = position < 8;
    const phase = ascending ? 'ascending' : 'descending';
    const primaryHand = hand === 'both' ? 'right' : hand;
    const primaryRun = PianoNotes.guidedScaleRun(scale, primaryHand);
    const note = primaryRun[position];
    const currentIndex = ascending ? position : position - 8;
    drawStaff(staff, ascending ? primaryRun.slice(0, 8) : primaryRun.slice(8), currentIndex, phase, primaryHand);
    PianoKeyboard.draw(keyboard, [note], primaryHand, document.querySelector('#guide-keyboard-caption'), scale);
    const together = hand === 'both';
    document.querySelector('#guide-primary-label').hidden = !together;
    document.querySelector('#guide-secondary-label').hidden = !together;
    secondStaff.toggleAttribute('hidden', !together);
    document.querySelector('#guide-current-second').hidden = !together;
    secondKeyboard.hidden = !together;
    document.querySelector('#guide-keyboard-second-caption').hidden = !together;
    if (together) {
      const leftRun = PianoNotes.guidedScaleRun(scale, 'left');
      const leftNote = leftRun[position];
      drawStaff(secondStaff, ascending ? leftRun.slice(0, 8) : leftRun.slice(8), currentIndex, phase, 'left');
      PianoKeyboard.draw(secondKeyboard, [leftNote], 'left', document.querySelector('#guide-keyboard-second-caption'), scale);
      document.querySelector('#guide-second-note').textContent = `${leftNote.displayName}${leftNote.octave}`;
      document.querySelector('#guide-second-finger').textContent = `Left hand · finger ${leftNote.finger}`;
    }
    document.querySelector('#guide-clef').textContent = together ? 'BOTH HANDS' : hand === 'right' ? 'TREBLE CLEF · RIGHT HAND' : 'BASS CLEF · LEFT HAND';
    document.querySelector('#guide-progress').textContent = `${ascending ? 'ASCENDING' : 'DESCENDING'} · ${position + 1} OF 15`;
    document.querySelector('#guide-current-note').textContent = `${note.displayName}${note.octave}`;
    document.querySelector('#guide-current-finger').textContent = together ? `Right hand · finger ${note.finger}` : `Play with finger ${note.finger}`;
    previous.disabled = position === 0;
    next.disabled = position === 14;
  }

  function selectHand(button) {
    for (const other of document.querySelectorAll('[data-hand]')) {
      const selected = other === button;
      other.classList.toggle('active', selected);
      other.setAttribute('aria-pressed', String(selected));
    }
    position = 0;
    resetPlayback();
    hand = button.dataset.hand;
    render();
  }

  for (const button of document.querySelectorAll('[data-hand]')) {
    button.addEventListener('click', () => selectHand(button));
  }
  previous.addEventListener('click', () => { if (position > 0) { position--; resetPlayback(); render(); } });
  next.addEventListener('click', () => { if (position < 14) { position++; resetPlayback(); render(); } });
  document.querySelector('#guide-restart').addEventListener('click', () => { position = 0; resetPlayback(); render(); });

  root.PianoScaleGuide = {
    show(key) { scale = key; position = 0; resetPlayback(); render(); },
    playNote(pitch) {
      if (completed) return;
      const hands = hand === 'both' ? ['right', 'left'] : [hand];
      const notes = hands.map(currentHand => ({ hand: currentHand, note: PianoNotes.guidedScaleRun(scale, currentHand)[position] }));
      const match = notes.find(entry => pitch === PianoNotes.midiNumber(entry.note, scale));
      if (!match) {
        const remaining = notes.filter(entry => !playedHands.has(entry.hand))
          .map(entry => `${entry.note.displayName}${entry.note.octave}`).join(' and ');
        midiFeedback.textContent = `You played ${PianoNotes.midiLabel(pitch)}. Try ${remaining}.`;
        return;
      }
      playedHands.add(match.hand);
      if (playedHands.size < hands.length) {
        const remaining = notes.find(entry => !playedHands.has(entry.hand));
        midiFeedback.textContent = `${match.hand === 'right' ? 'Right' : 'Left'} hand received. Play ${remaining.note.displayName}${remaining.note.octave} with your ${remaining.hand} hand.`;
        return;
      }
      if (position === 14) {
        completed = true;
        midiFeedback.textContent = 'Correct! Scale complete.';
        return;
      }
      position++;
      playedHands.clear();
      render();
      midiFeedback.textContent = 'Correct! Play the next note.';
    },
    pause() { resetPlayback(); }
  };
})(globalThis);
