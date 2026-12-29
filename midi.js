(function () {
  'use strict';

  const connect = document.querySelector('#midi-connect');
  const disconnect = document.querySelector('#midi-disconnect');
  const inputLabel = document.querySelector('#midi-input-label');
  const inputSelect = document.querySelector('#midi-input');
  const status = document.querySelector('#midi-status');
  let access = null;
  let input = null;
  let busy = false;

  function setStatus(message) {
    status.textContent = message;
  }

  function listInputs() {
    return [...access.inputs.values()].filter(device => device.state !== 'disconnected');
  }

  function refreshInputs() {
    const devices = listInputs();
    inputSelect.replaceChildren(new Option('Choose a MIDI input', ''));
    for (const device of devices) {
      inputSelect.add(new Option(device.name || 'Unnamed MIDI input', device.id));
    }
    inputSelect.value = input ? input.id : '';
    inputLabel.hidden = devices.length === 0;
    return devices;
  }

  async function closeInput() {
    window.resetPianoInput();
    if (!input) return;
    const oldInput = input;
    input = null;
    oldInput.onmidimessage = null;
    await oldInput.close();
  }

  async function selectInput(id) {
    if (busy) return;
    busy = true;
    inputSelect.disabled = true;
    disconnect.disabled = true;
    try {
      await closeInput();
      if (!id) {
        setStatus('Choose a MIDI input to play notes.');
        return;
      }
      const selected = access.inputs.get(id);
      if (!selected || selected.state === 'disconnected') {
        throw new Error('That MIDI input is no longer available.');
      }
      await selected.open();
      if (selected.state === 'disconnected') throw new Error('The piano disconnected while opening.');
      input = selected;
      input.onmidimessage = event => {
        const note = PianoNotes.midiNoteEvent(event.data);
        if (note) window.handlePianoMidi(note.pitch, note.pressed);
      };
      setStatus(`Connected: ${selected.name || 'MIDI input'}. Play the displayed note and octave.`);
    } catch (error) {
      setStatus(`Could not open the MIDI input: ${error.message}`);
    } finally {
      refreshInputs();
      inputSelect.disabled = false;
      disconnect.disabled = false;
      busy = false;
    }
  }

  connect.addEventListener('click', async () => {
    if (!window.isSecureContext) {
      setStatus('MIDI needs a secure page. Open this site using localhost, HTTPS, or a supported local-file browser.');
      return;
    }
    if (typeof navigator.requestMIDIAccess !== 'function') {
      setStatus('This browser does not support Web MIDI. Try Chrome or Edge.');
      return;
    }
    connect.disabled = true;
    setStatus('Requesting MIDI access. Allow permission if your browser asks.');
    try {
      access = await navigator.requestMIDIAccess({ sysex: false });
    } catch (error) {
      setStatus(`MIDI access was not granted: ${error.message} Check the browser’s MIDI permissions or try Chrome or Edge.`);
      connect.disabled = false;
      return;
    }
    access.onstatechange = event => {
      if (event.port.type !== 'input') return;
      if (input && input.state === 'disconnected') {
        window.resetPianoInput();
        input.onmidimessage = null;
        input = null;
        refreshInputs();
        setStatus('Piano disconnected. Reconnect it and select the MIDI input.');
      } else if (!busy) {
        const devices = refreshInputs();
        if (!input) setStatus(devices.length ? 'Choose a MIDI input to play notes.' : 'No MIDI input found. Connect and turn on your piano.');
      }
    };
    connect.hidden = true;
    disconnect.hidden = false;
    const devices = refreshInputs();
    if (devices.length === 1) await selectInput(devices[0].id);
    else setStatus(devices.length ? 'Choose your piano from the MIDI input list.' : 'No MIDI input found. Connect and turn on your piano.');
    connect.disabled = false;
  });

  inputSelect.addEventListener('change', () => { selectInput(inputSelect.value); });
  disconnect.addEventListener('click', async () => {
    if (busy) return;
    disconnect.disabled = true;
    try {
      await closeInput();
      access.onstatechange = null;
      access = null;
      inputLabel.hidden = true;
      connect.hidden = false;
      disconnect.hidden = true;
      setStatus('Piano disconnected. You can still use the buttons below.');
    } catch (error) {
      refreshInputs();
      setStatus(`Could not close the MIDI input: ${error.message}`);
    } finally {
      disconnect.disabled = false;
    }
  });
})();
