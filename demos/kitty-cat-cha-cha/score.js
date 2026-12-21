// THE SCORE: shared by the three demos. SONG picks which one.
(function () {
  const node = typeof require !== 'undefined';
  const U = node ? require('./engine/util') : globalThis.U;
  const MU = node ? require('./engine/music') : globalThis.MUSIC;
  const { m, makeClock, placeBar } = MU;
  const SONG = 'chacha';

  const s = (txt) => txt; // marker for readability
  const L = (show, syl) => ({ show, syl }); // syl: [sung, note, start8th, dur8ths]

  const CFG = {
    moon: {
      title: 'Boom Boom Moon', bpm: 115, genre: 'funk',
      chords: { C9: [['E3', 'Bb3', 'D4'], 'C2'], F9: [['A3', 'Eb4', 'G4'], 'F2'], G: [['B3', 'D4', 'F4'], 'G2'], Am7: [['G3', 'C4', 'E4'], 'A2'] },
      prog: ['C9', 'C9', 'C9', 'G', 'C9', 'G', 'Am7', 'F9', 'C9', 'G', 'C9', 'G', 'C9', 'G', 'C9'],
      lines: (() => {
        const A = L('Boom-boom, moon! Boom-boom, moon!', [['boom', 'C4', 0, 1], ['boom', 'C4', 1, 1], ['moon', 'G4', 2, 2], ['boom', 'C4', 4, 1], ['boom', 'C4', 5, 1], ['moon', 'A4', 6, 2]]);
        const B = L('Up, up, up we go!', [['up', 'G3', 0, 1], ['up', 'C4', 1, 1], ['up', 'E4', 2, 1], ['wee', 'G4', 3, 1], ['go', 'C5', 4, 3]]);
        return { 2: A, 3: B, 4: A, 5: B,
          6: L('Puppy, kitty, birdie too', [['pu', 'E4', 0, 1], ['pee', 'D4', 1, 1], ['ki', 'E4', 2, 1], ['tee', 'D4', 3, 1], ['bur', 'E4', 4, 1], ['dee', 'G4', 5, 1], ['too', 'C4', 6, 2]]),
          7: L('Zoom, zoom, zoom to the moon!', [['zoom', 'A3', 0, 1], ['zoom', 'C4', 1, 1], ['zoom', 'D4', 2, 1], ['too', 'E4', 3, 1], ['tha', 'D4', 4, 1], ['moon', 'C4', 5, 3]]),
          8: L('Hop on the rocket, one, two, three...', [['hop', 'E4', 0, 1], ['on', 'E4', 1, 1], ['tha', 'F4', 2, 1], ['ro', 'G4', 3, 1], ['ket', 'E4', 4, 1], ['wan', 'C4', 5, 1], ['too', 'D4', 6, 1], ['three', 'E4', 7, 1]]),
          9: L('Count down with me!', [['kaun', 'G4', 0, 2], ['daun', 'F4', 2, 1], ['with', 'E4', 3, 1], ['mee', 'D4', 4, 4]]),
          10: A, 11: B, 12: A, 13: B };
      })(),
      ev: { launch: 10, land: 12 },
    },
    tango: {
      title: 'Mango Tango', bpm: 108, genre: 'tango',
      chords: { Am: [['A3', 'C4', 'E4'], 'A2'], Dm: [['A3', 'D4', 'F4'], 'D2'], E7: [['G#3', 'D4', 'E4'], 'E2'], F: [['A3', 'C4', 'F4'], 'F2'] },
      prog: ['Am', 'E7', 'Am', 'E7', 'Am', 'E7', 'Am', 'E7', 'F', 'E7', 'Am', 'E7', 'Am', 'E7', 'Am'],
      lines: (() => {
        const A = L('Mango, mango, tango with me!', [['man', 'E4', 0, 1], ['go', 'C4', 1, 1], ['man', 'E4', 2, 1], ['go', 'C4', 3, 1], ['tan', 'A4', 4, 1], ['go', 'G4', 5, 1], ['with', 'F4', 6, 1], ['mee', 'E4', 7, 1]]);
        const B = L('Bam-ba-lam!', [['bam', 'B3', 0, 1], ['ba', 'D4', 1, 1], ['lam', 'E4', 2, 3]]);
        return { 2: A, 3: B, 4: A, 5: B,
          6: L('Banana slides to the left', [['ba', 'A3', 0, 1], ['na', 'C4', 1, 1], ['na', 'E4', 2, 1], ['slaidz', 'D4', 3, 2], ['too', 'C4', 5, 1], ['tha', 'B3', 6, 1], ['left', 'A3', 7, 1]]),
          7: L('Strawberry spins to the right', [['straw', 'B3', 0, 1], ['be', 'D4', 1, 1], ['ree', 'F4', 2, 1], ['spinz', 'E4', 3, 2], ['too', 'D4', 5, 1], ['tha', 'C4', 6, 1], ['rait', 'B3', 7, 1]]),
          8: L('Apple goes stomp, stomp, stomp!', [['a', 'C4', 0, 1], ['pel', 'E4', 1, 1], ['goz', 'A4', 2, 2], ['stomp', 'G4', 4, 1], ['stomp', 'F4', 5, 1], ['stomp', 'E4', 6, 2]]),
          9: L('Everybody... HO!', [['e', 'E4', 0, 1], ['vree', 'E4', 1, 1], ['bo', 'F4', 2, 1], ['dee', 'G#4', 3, 1], ['ho', 'A4', 4, 4]]),
          10: A, 11: B, 12: A, 13: B };
      })(),
      ev: { ho: 9 },
    },
    chacha: {
      title: 'Kitty Cat Cha-Cha', bpm: 112, genre: 'chacha',
      chords: { F: [['A3', 'C4', 'F4'], 'F2'], Bb: [['Bb3', 'D4', 'F4'], 'Bb1'], C7: [['Bb3', 'C4', 'E4'], 'C2'], Dm: [['A3', 'D4', 'F4'], 'D2'] },
      prog: ['F', 'C7', 'F', 'C7', 'F', 'C7', 'F', 'Bb', 'Dm', 'C7', 'F', 'C7', 'F', 'C7', 'F'],
      lines: (() => {
        const A = L('Kitty cat, meow! Cha-cha-', [['ki', 'C4', 0, 1], ['tee', 'A3', 1, 1], ['kat', 'C4', 2, 2], ['mee', 'F4', 4, 1], ['ow', 'E4', 5, 1], ['cha', 'D4', 6, 1], ['cha', 'D4', 7, 1]]);
        const B = L('-cha! Wiggle your tail!', [['cha', 'C4', 0, 2], ['wi', 'A3', 3, 1], ['gel', 'Bb3', 4, 1], ['yor', 'C4', 5, 1], ['teil', 'E4', 6, 2]]);
        return { 2: A, 3: B, 4: A, 5: B,
          6: L('Baby kitty steps around', [['bey', 'A3', 0, 1], ['bee', 'A3', 1, 1], ['ki', 'C4', 2, 1], ['tee', 'C4', 3, 1], ['steps', 'D4', 4, 1], ['a', 'C4', 5, 1], ['raund', 'A3', 6, 2]]),
          7: L('Mama kitty spins around', [['ma', 'Bb3', 0, 1], ['ma', 'Bb3', 1, 1], ['ki', 'D4', 2, 1], ['tee', 'D4', 3, 1], ['spinz', 'F4', 4, 1], ['a', 'D4', 5, 1], ['raund', 'Bb3', 6, 2]]),
          8: L('Papa kitty jumps up high', [['pa', 'A3', 0, 1], ['pa', 'A3', 1, 1], ['ki', 'D4', 2, 1], ['tee', 'D4', 3, 1], ['jumps', 'F4', 4, 1], ['up', 'E4', 5, 1], ['hai', 'D4', 6, 2]]),
          9: L("Knock knock! Who's there? WOOF WOOF!", [['nok', 'G3', 0, 1], ['nok', 'G3', 1, 1], ['hooz', 'C4', 2, 1], ['dher', 'E4', 3, 2], ['woof', 'G4', 5, 1], ['woof', 'E4', 6, 2]]),
          10: A, 11: B,
          12: L('Puppy dog, woof! Cha-cha-', [['pu', 'C4', 0, 1], ['pee', 'A3', 1, 1], ['dog', 'C4', 2, 2], ['woo', 'F4', 4, 1], ['oof', 'E4', 5, 1], ['cha', 'D4', 6, 1], ['cha', 'D4', 7, 1]]),
          13: L('-cha! Wag your fluffy tail!', [['cha', 'C4', 0, 2], ['wag', 'A3', 3, 1], ['yor', 'Bb3', 4, 1], ['fla', 'C4', 5, 1], ['fee', 'D4', 6, 1], ['teil', 'E4', 7, 1]]) };
      })(),
      ev: { dog: 9 },
    },
  };

  const C = CFG[SONG];
  const FPS = 30;
  const FORMAT = U.pickFormat('9:16');
  const [W, H] = U.formatSize(FORMAT);
  const SAFE = U.safeArea(W, H);
  const WIDE = W / H > 1.2;
  const clock = makeClock({ bpm: C.bpm, offset: 0.4 });
  const { T, BEAT } = clock;
  const BARS = 14;
  const DURATION = T(BARS) + 1.6;
  const S = { intro: [0, T(2)], hook: [T(2), T(6)], verse: [T(6), T(10)], hook2: [T(10), T(14)], outro: [T(14), DURATION] };

  const chords = C.prog.map((name, b) => ({ t0: T(b), t1: b === BARS ? DURATION : T(b + 1), name, notes: C.chords[name][0].map(m), bass: m(C.chords[name][1]) }));
  const chordAt = (t) => chords.find((c) => t >= c.t0 && t < c.t1);

  // every sung syllable, timed: [{t, dur, midi, syl, bar, i}]
  const lines = [];
  for (const [bar, ln] of Object.entries(C.lines)) {
    const b = +bar;
    const notes = placeBar(clock, ln.syl.map(([, n, st, d]) => [n, st, d]), b).map((n, i) => ({ ...n, syl: ln.syl[i][0], bar: b, i }));
    lines.push({ bar: b, show: ln.show, t0: T(b), t1: T(b + 1), notes });
  }
  const sung = lines.flatMap((l) => l.notes);

  const ev = {};
  for (const [k, bar] of Object.entries(C.ev)) ev[k] = T(bar);
  ev.end = T(BARS);
  // extra hits
  if (SONG === 'tango') { ev.stomps = [T(8, 2), T(8, 2.5), T(8, 3)]; ev.ho = T(9, 2); }
  if (SONG === 'chacha') { ev.woofs = [T(9, 2.5), T(9, 3)]; ev.dog = T(9, 2.5); }
  if (SONG === 'moon') { ev.count = [T(9, 0), T(9, 1), T(9, 2), T(9, 3)]; }

  const markers = { hook: { t: T(2), sync: 'a' }, verse: T(6), hook2: T(10), end: ev.end };
  if (ev.launch) markers.launch = { t: ev.launch, sync: 'av' };
  if (ev.land) markers.land = { t: ev.land, sync: 'av' };
  if (SONG === 'tango') markers.ho = { t: ev.ho, sync: 'av' };
  if (SONG === 'chacha') markers.dog = { t: ev.dog, sync: 'av' };

  const SCORE = { SONG, C, FPS, FORMAT, W, H, SAFE, WIDE, DURATION, BARS, clock, T, BEAT, S, m, chords, chordAt, lines, sung, ev, markers };
  if (node) module.exports = SCORE; else globalThis.SCORE = SCORE;
})();
