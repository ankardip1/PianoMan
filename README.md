# Note by Note

A small, offline-friendly piano note-reading trainer. Open `index.html` in a modern browser; no installation or server is needed.

Choose treble, bass, or both, then identify each note using the buttons or the A–G keys. Hints show a reference note for the selected clef. The session counter resets when the page is reloaded or when you select **Reset session**.

The timer measures from when a quiz note becomes active to your first answer and pauses when the page is hidden. The last response time is displayed. Within the current session, slower staff positions become more likely to appear; unseen positions still have a chance. Timings are tracked separately for random notes and each key in measure practice, with each recorded response capped at 30 seconds for weighting. Resetting the session or reloading the page clears timings and scores.

Choose **Practice scales** for a guided one-octave C, D, or B-flat major scale. Select left, right, or both hands together and play up and back down, playing the top note once. In both-hands mode, the app waits for both notes at each step, in either order. The hands are two octaves apart: the right-hand guide starts in octave 4 (middle C is C4) and the left-hand guide in octave 2. The staff switches to descending after the top note. Use **Next note** to move manually or connect a MIDI piano to advance by playing. **Start again** restarts the scale. The staff and keyboard show suggested fingerings: 1 is the thumb and 5 is the little finger. Fingering is a suggestion, not the only possible choice; for reference, see [PianoScales.org's major scale fingerings](https://www.pianoscales.org/major.html).

Choose **Practice chords** for the three primary major chords (I, IV, V) in C, D, or B-flat major. For example, B-flat major contains B-flat, E-flat, and F major chords. Each chord is a root-position triad with its root repeated an octave higher. Choose a chord and hand; the staff, keyboard, note names and suggested fingers show the four-note shape. With MIDI connected, hold all four indicated notes simultaneously in the displayed octaves, then release them before repeating. The guide does not check fingering or pedal technique.

Choose **Measures** to identify four highlighted quarter notes in order in a 4/4 measure. Choose a key and clef; **Both** picks a clef for each new measure. A new measure is generated after the fourth answer, taking the recorded response times into account. Pressing a note letter on the computer keyboard answers using the accidental from the selected key.

## Connecting a MIDI piano

Connect and turn on the piano, then click **Connect piano** and allow MIDI permission if prompted. With more than one input, choose the piano from the list. The Roland FP-10 uses its USB COMPUTER port; a USB Type-B data cable connects it to a computer.

Play the written note in the correct octave in random notes, measures, or scale practice. Correct MIDI answers advance automatically; in the reading quizzes a wrong note shows the answer and requires **Next note**. In the scale guide, retry a wrong note. For chords, hold all four keys simultaneously. Manual controls remain available. MIDI reports notes, not which fingers you use.

Web MIDI requires a supported browser and secure context. Chrome or Edge on a computer are good starting points; support on phones and Bluetooth varies. A local file or `localhost` may work depending on the browser; an HTTPS site also qualifies. If permission is denied, check browser settings or try `localhost`. No MIDI data is sent to a server by this app.

The app does not import sheet music.

To run the note-position tests, install Node.js and run `node --test tests\music.test.js` from this folder.
