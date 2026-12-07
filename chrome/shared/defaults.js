// Shared constants and helpers. Loaded by content scripts, popup and new tab.
(function () {
  const SP = (globalThis.SP = globalThis.SP || {});

  SP.DEFAULT_WARDROBE = {
    hat: 'top', scarf: 'red', face: 'smile', nose: 'carrot',
    glasses: 'none', arms: 'sticks', buttons: 'coal', buddy: 'none'
  };

  // Settings live in chrome.storage.sync.
  SP.DEFAULTS = {
    enabled: true,
    snowOn: true,
    snowStyle: 'classic',
    intensity: 'normal',
    flakeSize: 1,
    flakeSpeed: 1,
    flakeColor: '#ffffff',
    mouseWind: true,
    pile: true,
    settle: true,
    vignette: false,
    lightsOn: true,
    lightPattern: 'classic',
    santaOn: true,
    santaFreq: 'normal',
    cursorOn: false,
    newYear: true,
    soundOn: true,
    volume: 0.5,
    notesOn: true,
    noteButton: true, wishStar: true,
    excluded: [],
    scene: 'forest',
    fireplaceSound: false,
    wardrobe: SP.DEFAULT_WARDROBE
  };

  SP.SNOW_STYLES = [
    ['classic', 'Classic'], ['fluffy', 'Fluffy'], ['crystal', 'Crystal star'],
    ['golden', 'Golden'], ['blizzard', 'Blizzard'], ['rainbow', 'Rainbow sparkle']
  ];

  SP.LIGHT_PATTERNS = [
    ['classic', 'Classic'], ['warm', 'Warm white'], ['chasing', 'Chasing'],
    ['rainbow', 'Rainbow'], ['candy', 'Candy cane'], ['icy', 'Icy'],
    ['firelight', 'Firelight'], ['golden', 'Golden'], ['party', 'Party flash'],
    ['starry', 'Starry twinkle']
  ];

  SP.WARDROBE = {
    hat: [['none', 'None'], ['top', 'Top hat'], ['beanie', 'Beanie'], ['santa', 'Santa hat'],
      ['crown', 'Crown'], ['earmuffs', 'Earmuffs'], ['antlers', 'Antlers'], ['elf', 'Elf hat']],
    scarf: [['none', 'None'], ['red', 'Red'], ['green', 'Green'], ['blue', 'Blue'],
      ['candy', 'Candy stripe'], ['rainbow', 'Rainbow']],
    face: [['smile', 'Smile'], ['grin', 'Big grin'], ['surprised', 'Surprised'],
      ['wink', 'Wink'], ['sleepy', 'Sleepy']],
    nose: [['carrot', 'Carrot'], ['button', 'Button'], ['cherry', 'Cherry'], ['star', 'Star']],
    glasses: [['none', 'None'], ['round', 'Round'], ['shades', 'Shades'], ['star', 'Star frames']],
    arms: [['sticks', 'Sticks'], ['mittens', 'Mittens'], ['broom', 'Broom'], ['none', 'None']],
    buttons: [['coal', 'Coal'], ['candy', 'Candy'], ['gold', 'Gold']],
    buddy: [['none', 'None'], ['penguin', 'Penguin'], ['robin', 'Robin'],
      ['bunny', 'Bunny'], ['reindeer', 'Reindeer']]
  };

  SP.NOTE_COLORS = {
    yellow: { bg: '#fff3a8', fg: '#3b3200', bar: '#f5e27a' },
    pink: { bg: '#ffd1dc', fg: '#4a1424', bar: '#f7b3c5' },
    mint: { bg: '#c9f5dc', fg: '#0f3d26', bar: '#a6e9c3' },
    sky: { bg: '#cfe8ff', fg: '#0d2c4a', bar: '#acd5fb' },
    lavender: { bg: '#e3d7ff', fg: '#2b1859', bar: '#cdbbfb' },
    peach: { bg: '#ffdcc2', fg: '#4a2410', bar: '#fbc39c' },
    holly: { bg: '#1f6b45', fg: '#f2fff6', bar: '#17573a' },
    berry: { bg: '#a3203a', fg: '#fff2f4', bar: '#86172e' },
    snow: { bg: '#f7fbff', fg: '#1d3a57', bar: '#ddeaf6' }
  };

  SP.JOKES = [
    'What do snowmen eat for breakfast? Frosted flakes!',
    'Why was the Christmas tree bad at knitting? It kept dropping its needles.',
    'What do you call a snowman in July? A puddle.',
    'What kind of music do elves like best? Wrap music!',
    'What do you get if you cross a bell with a skunk? Jingle smells.',
    'What did one snowman say to the other? "Do you smell carrots?"',
    'What kind of photos do elves take? Elfies!',
    'What falls in winter but never gets hurt? Snow.',
    'Why did the gingerbread cookie go to the doctor? It was feeling crummy.',
    'How do snowmen get around? They ride an icicle.',
    'What do you call an old snowman? Water.',
    'Why are Christmas trees so fond of the past? Because the present is beneath them.'
  ];

  SP.hostOf = (url) => { try { return new URL(url).hostname; } catch (e) { return ''; } };
  SP.pageKey = (url) => String(url || '').split('#')[0];
  SP.isExcluded = (host, list) =>
    !!host && (list || []).some((e) => host === e || host.endsWith('.' + e));

  SP.getSettings = async () => {
    const s = await chrome.storage.sync.get(SP.DEFAULTS);
    s.wardrobe = Object.assign({}, SP.DEFAULT_WARDROBE, s.wardrobe);
    return s;
  };

  SP.noteVisibleOn = (n, url, host) =>
    n.scope === 'all' || (n.scope === 'site' && n.host === host) ||
    (n.scope === 'page' && n.url === SP.pageKey(url));

  SP.getAllNotes = async () => {
    const all = await chrome.storage.local.get(null);
    return Object.keys(all).filter((k) => k.startsWith('note:')).map((k) => all[k])
      .sort((a, b) => (b.updated || 0) - (a.updated || 0));
  };

  SP.randomWardrobe = () => {
    const w = {};
    for (const k in SP.WARDROBE) {
      const opts = SP.WARDROBE[k];
      w[k] = opts[Math.floor(Math.random() * opts.length)][0];
    }
    return w;
  };
})();
