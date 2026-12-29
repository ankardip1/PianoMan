(function () {
  'use strict';

  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const svgNS = 'http://www.w3.org/2000/svg';
  const staffLines = $('#staff-lines');
  const clefSymbol = $('#clef-symbol');
  const keySignature = $('#key-signature');
  const measureSymbols = $('#measure-symbols');
  const noteSymbol = $('#note-symbol');
  const feedback = $('#feedback');
  const hint = $('#hint');
  const nextButton = $('#next-button');
  const timingStats = PianoNotes.createTimingStats();
  let selection = 'treble';
  let mode = 'notes';
  let scale = 'C';
  let note;
  let measure = [];
  let measureIndex = 0;
  let answered = false;
  let correct = 0;
  let attempts = 0;
  let startedAt = null;
  let elapsedBeforePause = 0;
  let autoAdvance = null;

  function timingContext() {
    return mode === 'notes' ? 'notes' : `${mode}:${scale}`;
  }

  function startTimer() {
    elapsedBeforePause = 0;
    startedAt = document.hidden ? null : performance.now();
  }

  function elapsedTime() {
    return elapsedBeforePause + (startedAt === null ? 0 : performance.now() - startedAt);
  }

  function svgElement(tag, attributes) {
    const element = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    return element;
  }

  for (let y = 55; y <= 135; y += 20) {
    staffLines.append(svgElement('line', { x1: 65, x2: 535, y1: y, y2: y, stroke: '#bac9bc', 'stroke-width': 1.5 }));
  }

  function drawNote() {
    clefSymbol.replaceChildren();
    keySignature.replaceChildren();
    measureSymbols.replaceChildren();
    noteSymbol.replaceChildren();
    if (note.clef === 'treble') {
      const clef = svgElement('text', { x: 90, y: 146, fill: '#344e3e', 'font-size': 106, 'font-family': "'Segoe UI Symbol', 'Noto Music', serif" });
      clef.textContent = '𝄞';
      clefSymbol.append(clef);
    } else {
      const clef = svgElement('text', { x: 92, y: 122, fill: '#344e3e', 'font-size': 83, 'font-family': "'Segoe UI Symbol', 'Noto Music', serif" });
      clef.textContent = '𝄢';
      clefSymbol.append(clef);
    }
    if (mode !== 'notes') {
      PianoNotes.keySignature(scale, note.clef).forEach(({ symbol, y }, index) => {
        const accidental = svgElement('text', {
          x: 155 + index * 20, y: y + (symbol === '♭' ? -7 : 0), fill: '#344e3e', 'font-size': 38,
          'font-family': "'Segoe UI Symbol', 'Noto Music', serif",
          'text-anchor': 'middle', 'dominant-baseline': 'central'
        });
        accidental.textContent = symbol;
        keySignature.append(accidental);
      });
    }
    if (mode === 'measure') {
      for (const x of [225, 525]) {
        measureSymbols.append(svgElement('line', { x1: x, x2: x, y1: 55, y2: 135, stroke: '#344e3e', 'stroke-width': 2 }));
      }
      for (const y of [86, 126]) {
        const digit = svgElement('text', { x: 205, y, fill: '#344e3e', 'font-size': 39, 'font-weight': 'bold', 'font-family': 'Georgia, serif', 'text-anchor': 'middle' });
        digit.textContent = '4';
        measureSymbols.append(digit);
      }
      measureSymbols.append(svgElement('rect', {
        x: 239 + measureIndex * 75, y: 3, width: 38, height: 198, rx: 12, fill: '#e8f1e7', 'fill-opacity': 0.6
      }));
    }
    const displayedNotes = mode === 'measure' ? measure : [note];
    displayedNotes.forEach((displayed, index) => {
      const x = mode === 'measure' ? 258 + index * 75 : 300;
      for (const y of PianoNotes.ledgerLines(displayed.y)) {
        noteSymbol.append(svgElement('line', { x1: x - 23, x2: x + 23, y1: y, y2: y, stroke: '#344e3e', 'stroke-width': 2 }));
      }
      const stemUp = displayed.y >= 95;
      noteSymbol.append(svgElement('line', {
        x1: x + (stemUp ? 9 : -9), x2: x + (stemUp ? 9 : -9),
        y1: displayed.y, y2: displayed.y + (stemUp ? -58 : 58),
        stroke: '#344e3e', 'stroke-width': 2.5
      }));
      noteSymbol.append(svgElement('ellipse', { cx: x, cy: displayed.y, rx: 12, ry: 8, fill: '#344e3e', transform: `rotate(-18 ${x} ${displayed.y})` }));
    });
    const label = note.clef === 'treble' ? 'Treble' : 'Bass';
    $('#clef-name').textContent = `${label.toUpperCase()} CLEF`;
    const keyLabel = mode !== 'notes' ? `, ${PianoNotes.getScale(scale).label} key signature` : '';
    const notesLabel = mode === 'measure' ? `, 4/4 measure, identifying note ${measureIndex + 1} of 4` : ', with a note to identify';
    $('#staff').setAttribute('aria-label', `${label} clef staff${keyLabel}${notesLabel}`);
  }

  function displayName(letter) {
    return mode !== 'notes' ? PianoNotes.noteName(letter, scale) : letter;
  }

  function newNote() {
    const weight = candidate => timingStats.weight(candidate, timingContext());
    if (mode === 'measure') {
      measure = [];
      let previous = note;
      for (let i = 0; i < 4; i++) {
        const clef = i === 0 ? selection : measure[0].clef;
        const generated = PianoNotes.nextNote(clef, previous, Math.random, true, weight);
        measure.push(generated);
        previous = generated;
      }
      measureIndex = 0;
      note = measure[0];
    } else {
      note = PianoNotes.nextNote(selection, note, Math.random, false, weight);
    }
    showCurrentNote();
  }

  function showCurrentNote() {
    clearTimeout(autoAdvance);
    autoAdvance = null;
    $('#exercise-direction').textContent = mode === 'measure'
      ? `${PianoNotes.getScale(scale).label.toUpperCase()} · NOTE ${measureIndex + 1} OF 4`
      : 'WHAT NOTE IS THIS?';
    answered = false;
    drawNote();
    hint.hidden = true;
    $('#hint-button').textContent = '✧ Show a hint';
    nextButton.hidden = true;
    feedback.textContent = 'Ready when you are.';
    feedback.classList.remove('result');
    for (const button of $$('.answer')) {
      button.disabled = false;
      button.textContent = displayName(button.dataset.note);
      button.classList.remove('correct', 'incorrect');
    }
    startTimer();
  }

  function answer(value, playedMidi = null) {
    if (answered || mode === 'scale' || mode === 'chords') return;
    answered = true;
    const elapsed = elapsedTime();
    startedAt = null;
    timingStats.record(note, timingContext(), elapsed);
    $('#last-time').textContent = `${(elapsed / 1000).toFixed(1)} s`;
    attempts++;
    const key = mode === 'measure' ? scale : 'C';
    const isCorrect = playedMidi === null ? value === note.name : playedMidi === PianoNotes.midiNumber(note, key);
    if (isCorrect) correct++;
    $('#correct-count').textContent = correct;
    $('#attempt-count').textContent = attempts;
    const expected = `${displayName(note.name)}${playedMidi === null ? '' : note.octave}`;
    feedback.textContent = isCorrect
      ? `That's right! This is ${expected}.`
      : playedMidi === null
        ? `Not quite. This is ${expected}. Keep going!`
        : `You played ${PianoNotes.midiLabel(playedMidi)}. The note is ${expected}.`;
    feedback.classList.add('result');
    for (const button of $$('.answer')) {
      button.disabled = true;
      if (button.dataset.note === note.name) button.classList.add('correct');
      if (!isCorrect && button.dataset.note === value) button.classList.add('incorrect');
    }
    nextButton.hidden = false;
    nextButton.textContent = mode === 'measure' && measureIndex === 3 ? 'Next measure →' : 'Next note →';
    if (playedMidi !== null && isCorrect) autoAdvance = setTimeout(advanceReading, 650);
  }

  function advanceReading() {
    if (mode === 'measure' && measureIndex < 3) {
      note = measure[++measureIndex];
      showCurrentNote();
    } else {
      newNote();
    }
  }

  for (const button of $$('.clef-button')) {
    button.addEventListener('click', () => {
      selection = button.dataset.clef;
      for (const other of $$('.clef-button')) {
        const active = other === button;
        other.classList.toggle('active', active);
        other.setAttribute('aria-pressed', String(active));
      }
      newNote();
    });
  }
  for (const button of $$('.mode-button')) {
    button.addEventListener('click', () => {
      if (mode === 'scale') PianoScaleGuide.pause();
      if (mode === 'chords') PianoChordGuide.pause();
      mode = button.dataset.mode;
      clearTimeout(autoAdvance);
      autoAdvance = null;
      for (const other of $$('.mode-button')) {
        const active = other === button;
        other.classList.toggle('active', active);
        other.setAttribute('aria-pressed', String(active));
      }
      $('#scale-control').hidden = mode === 'notes';
      $('#reading-practice').hidden = mode === 'scale' || mode === 'chords';
      $('#scale-guide').hidden = mode !== 'scale';
      $('#chord-guide').hidden = mode !== 'chords';
      $('#practice-title').textContent = mode === 'chords' ? 'Practice chords' : mode === 'scale' ? 'Practice a scale' : 'Name that note';
      $('#exercise-tag').textContent = mode === 'chords' ? 'MAJOR CHORDS' : mode === 'measure' ? '4/4 MEASURE' : mode === 'scale' ? 'SCALE PRACTICE' : 'SINGLE NOTES';
      $('#score-caption').textContent = mode === 'measure'
        ? 'Read the highlighted quarter note, then work through the measure.'
        : 'Look at the note, then choose its letter below.';
      if (mode === 'scale') {
        startedAt = null;
        PianoScaleGuide.show(scale);
      } else if (mode === 'chords') {
        startedAt = null;
        PianoChordGuide.show(scale);
      } else {
        newNote();
      }
    });
  }
  for (const button of $$('.scale-button')) {
    button.addEventListener('click', () => {
      scale = button.dataset.scale;
      for (const other of $$('.scale-button')) {
        const active = other === button;
        other.classList.toggle('active', active);
        other.setAttribute('aria-pressed', String(active));
      }
      if (mode === 'scale') PianoScaleGuide.show(scale);
      else if (mode === 'chords') PianoChordGuide.show(scale);
      else newNote();
    });
  }
  for (const button of $$('.answer')) button.addEventListener('click', () => answer(button.dataset.note));
  $('#hint-button').addEventListener('click', () => {
    hint.hidden = !hint.hidden;
    hint.textContent = note.clef === 'treble'
      ? 'Treble clef: the bottom line is E. Count up through the musical alphabet.'
      : 'Bass clef: the bottom line is G. Count up through the musical alphabet.';
    if (mode !== 'notes') {
      const signatureHint = { C: 'No sharps or flats.', D: 'F and C are sharp in every octave.', Bb: 'B and E are flat in every octave.' };
      hint.textContent += ` ${signatureHint[scale]}`;
    }
    $('#hint-button').textContent = hint.hidden ? '✧ Show a hint' : '✧ Hide hint';
  });
  nextButton.addEventListener('click', advanceReading);
  $('#reset-button').addEventListener('click', () => {
    correct = 0;
    attempts = 0;
    $('#correct-count').textContent = '0';
    $('#attempt-count').textContent = '0';
    $('#last-time').textContent = '—';
    timingStats.reset();
    if (mode !== 'scale' && mode !== 'chords') newNote();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === 'chords') PianoChordGuide.pause();
    if (answered || mode === 'scale' || mode === 'chords') return;
    if (document.hidden && startedAt !== null) {
      elapsedBeforePause += performance.now() - startedAt;
      startedAt = null;
    } else if (!document.hidden && startedAt === null) {
      startedAt = performance.now();
    }
  });
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    if (event.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
    const key = event.key.toUpperCase();
    if ('ABCDEFG'.includes(key) && key.length === 1) answer(key);
  });
  window.handlePianoMidi = (pitch, pressed = true) => {
    if (document.hidden) return;
    if (mode === 'chords') PianoChordGuide.noteEvent(pitch, pressed);
    else if (pressed && mode === 'scale') PianoScaleGuide.playNote(pitch);
    else if (pressed) answer(null, pitch);
  };
  window.resetPianoInput = () => {
    if (mode === 'chords') PianoChordGuide.pause();
    if (mode === 'scale') PianoScaleGuide.pause();
  };
  newNote();
})();
