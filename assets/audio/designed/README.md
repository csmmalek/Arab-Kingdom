# Layered original game sound design

Twenty locally generated stereo PCM WAV clips, 44.1 kHz / 16-bit. These are original procedural sound designs, **not field recordings**, not AI speech, and not recordings or extracted audio from Royal Match. No third-party samples are included in this directory. Existing imported Relics sounds remain intact in their original directory; the music remains the repository's uploaded Winter season track.

Reproduce with Python + numpy:

```sh
python3 -m pip install --target .arena/audio-tools numpy
PYTHONPATH=.arena/audio-tools python3 tools/design-audio.py
```

- Ice: short inharmonic resonances, small delayed chips and filtered noise, rather than a single high beep.
- Explosion: low body, fast impact, air and a small debris tail. No sub-bass-only cue (phone speakers still get the attack).
- Rotor: distinct acceleration, a seamless periodic rotor/air loop, and a landing/stop transient.
- Rocket: filtered air sweep, separate from electric charging.
- Light ball: charge, short target tick, and a separate discharge.
- Win: a short newly composed layered tonal/bell phrase; not an existing game's melody.

Peak/RMS and duration are recorded in `manifest.json`. The mixer adds event gains, per-event rate limits, a ten-voice budget, a compressor, priority for win/lose, and music ducking. Technical waveform/browser checks do not constitute a subjective listening review or guarantee phone-speaker quality. Audition on the complete preview page, including a conservative master-volume slider.
