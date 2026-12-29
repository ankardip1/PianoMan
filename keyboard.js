(function (root) {
  'use strict';

  const letters = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

  function draw(keyboard, notes, hand, caption, key, held = new Set()) {
    keyboard.replaceChildren();
    const baseOctave = hand === 'right' ? 4 : 2;
    const baseIndex = baseOctave * 7;
    const whiteKeyCount = Math.max(15, ...notes.map(note =>
      note.index - baseIndex + 1 + (note.displayName.endsWith('♯') ? 1 : 0)));

    function className(type, match) {
      const note = notes.find(match);
      return `piano-${type}${note ? ' current' : ''}${note && held.has(PianoNotes.midiNumber(note, key)) ? ' pressed' : ''}`;
    }

    for (let index = 0; index < whiteKeyCount; index++) {
      const letter = letters[index % 7];
      const white = document.createElement('span');
      white.className = className('white', note => note.index === baseIndex + index && note.displayName.length === 1);
      if (letter === 'C') {
        const label = document.createElement('span');
        label.className = 'piano-key-label';
        label.textContent = `C${baseOctave + Math.floor(index / 7)}`;
        white.append(label);
      }
      keyboard.append(white);
      if (['C', 'D', 'F', 'G', 'A'].includes(letter) && index < whiteKeyCount - 1) {
        const black = document.createElement('span');
        const nextLetter = letters[(index + 1) % 7];
        black.className = className('black', note =>
          (note.index === baseIndex + index && note.displayName === `${letter}♯`) ||
          (note.index === baseIndex + index + 1 && note.displayName === `${nextLetter}♭`));
        black.style.left = `${(index + 1) * 100 / whiteKeyCount}%`;
        black.style.width = `${64.5 / whiteKeyCount}%`;
        keyboard.append(black);
      }
    }
    const lastIndex = baseIndex + whiteKeyCount - 1;
    keyboard.setAttribute('aria-label', `Keyboard from C${baseOctave} to ${letters[lastIndex % 7]}${Math.floor(lastIndex / 7)}, highlighting ${notes.map(note => `${note.displayName}${note.octave}`).join(', ')}`);
    caption.textContent = `${hand === 'right' ? 'Right' : 'Left'} hand keyboard starts at C${baseOctave}${hand === 'right' ? ' (middle C)' : ''}.`;
  }

  root.PianoKeyboard = { draw };
})(globalThis);
