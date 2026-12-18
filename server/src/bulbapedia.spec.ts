import {
  extractSection,
  fetchWikitext,
  parseDynamaxReleases,
  parseGigantamaxReleases,
  parseMegaReleases,
  parseMspGoCodes,
  parseReleaseDate,
  parseShinyReleases,
  parseSpeciesReleases,
  parseUnreleasedForms,
  stripComments,
  templateCalls,
} from './bulbapedia';
import {
  availabilityPage,
  dynamaxPage,
  megaSection,
  row,
  shinyPage,
  shinyRow,
  speciesSections,
} from './bulbapedia.test-helpers';

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('parseMspGoCodes', () => {
  it('reads the code and ignores named parameters and modifiers', () => {
    expect(
      parseMspGoCodes(
        '{{MSP/GO|size=80|0003GMax s|Venusaur|shadow=yes}}{{MSP/GO|0521 f|Unfezant}}{{MSP/GO|0892R|Urshifu}}'
      )
    ).toEqual([
      { code: '0003GMax s', dexNr: 3, formCode: 'GMax', name: 'Venusaur' },
      { code: '0521 f', dexNr: 521, formCode: '', name: 'Unfezant' },
      { code: '0892R', dexNr: 892, formCode: 'R', name: 'Urshifu' },
    ]);
  });

  it('appends a form given as a named parameter to the form letters', () => {
    expect(parseMspGoCodes('{{MSP/GO|size=80|0222|form=G|Corsola}}')).toEqual([
      { code: '0222 (form=G)', dexNr: 222, formCode: 'G', name: 'Corsola' },
    ]);
  });

  it('throws on a template without a dex-number code', () => {
    expect(() => parseMspGoCodes('{{MSP/GO|West Sea}}')).toThrow(/unrecognized Pokemon code/);
  });
});

describe('parseReleaseDate', () => {
  it.each([
    ['Oct 26, 2024', '2024-10-26'],
    ['Sep 4, 2024', '2024-09-04'],
    ['Sept. 4, 2024', '2024-09-04'],
    ['November 6, 2026 (global)', '2026-11-06'],
  ])('parses %s', (cell, expected) => {
    expect(parseReleaseDate(cell)).toBe(expected);
  });

  it.each(['TBA', 'Foo 1, 2024', '2024-10-26'])('returns null for %s', (cell) => {
    expect(parseReleaseDate(cell)).toBeNull();
  });
});

describe('extractSection', () => {
  const wikitext = [
    '==First==',
    'first body',
    '===Nested===',
    'nested body',
    '==Second==',
    'second body',
  ].join('\n');

  it('returns the body up to the next heading of the same level, including subsections', () => {
    expect(extractSection(wikitext, 'First')).toBe('first body\n===Nested===\nnested body');
  });

  it('runs to the end of the page for the last section', () => {
    expect(extractSection(wikitext, 'Second')).toBe('second body');
  });

  it('stops a subsection at the next higher-level heading', () => {
    expect(extractSection(wikitext, 'Nested')).toBe('nested body');
  });

  it('throws when the heading is missing', () => {
    expect(() => extractSection(wikitext, 'Missing')).toThrow(/section "Missing" not found/);
  });
});

describe('parseDynamaxReleases', () => {
  it('reads dated species from the release table only, merging gender variants', () => {
    const releases = parseDynamaxReleases(
      dynamaxPage([row('Jun 1, 2025', '{{MSP/GO|0415|Combee}}{{MSP/GO|0415 f|Combee}}')])
    );

    expect(releases).toContainEqual({ dexNr: 415, form: null, releasedOn: '2025-06-01' });
    expect(releases.filter((r) => r.dexNr === 415)).toHaveLength(1);
    expect(releases.some((r) => r.dexNr === 150 || r.dexNr === 151)).toBe(false);
    expect(releases).toHaveLength(101);
  });

  it('ignores table lines before the first row, such as a caption', () => {
    const releases = parseDynamaxReleases(
      dynamaxPage([]).replace(
        '{| class="roundy"',
        '{| class="roundy"\n|+ Caption naming {{MSP/GO|0151|Mew}}'
      )
    );

    expect(releases.some((r) => r.dexNr === 151)).toBe(false);
    expect(releases).toHaveLength(100);
  });

  it('keeps announced future releases, with their date', () => {
    const releases = parseDynamaxReleases(
      dynamaxPage([row('Oct 19, 2026', '{{MSP/GO|0215|Sneasel}}')])
    );

    expect(releases).toContainEqual({ dexNr: 215, form: null, releasedOn: '2026-10-19' });
  });

  it('keeps the earliest date for a Pokemon listed in more than one row', () => {
    const releases = parseDynamaxReleases(
      dynamaxPage([
        row('Jul 1, 2025', '{{MSP/GO|0850|Sizzlipede}}'),
        row('May 1, 2025', '{{MSP/GO|0850|Sizzlipede}}'),
        row('Aug 1, 2025', '{{MSP/GO|0850|Sizzlipede}}'),
      ])
    );

    expect(releases.filter((r) => r.dexNr === 850)).toEqual([
      { dexNr: 850, form: null, releasedOn: '2025-05-01' },
    ]);
  });

  it('maps per-form codes to pokemon-go-api form values', () => {
    const releases = parseDynamaxReleases(
      dynamaxPage([
        row('Nov 16, 2024', '{{MSP/GO|0849A|Toxtricity}}{{MSP/GO|0849L|Toxtricity}}'),
        row('Feb 1, 2025', '{{MSP/GO|0892|Urshifu}}{{MSP/GO|0892R|Urshifu}}'),
      ])
    );

    expect(releases).toEqual(
      expect.arrayContaining([
        { dexNr: 849, form: 'AMPED', releasedOn: '2024-11-16' },
        { dexNr: 849, form: 'LOW_KEY', releasedOn: '2024-11-16' },
        { dexNr: 892, form: 'SINGLE_STRIKE', releasedOn: '2025-02-01' },
        { dexNr: 892, form: 'RAPID_STRIKE', releasedOn: '2025-02-01' },
      ])
    );
    expect(releases.some((r) => (r.dexNr === 849 || r.dexNr === 892) && !r.form)).toBe(false);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it.each([
    ['an unmapped form letter', '{{MSP/GO|0555G|Darmanitan}}', 555, '"0555G"'],
    [
      'an unlisted letter for a species with mapped forms',
      '{{MSP/GO|0849X|Toxtricity}}',
      849,
      '"0849X"',
    ],
  ])('treats %s as the whole species and warns', (_, pokemon, dexNr, warning) => {
    const releases = parseDynamaxReleases(dynamaxPage([row('Jun 1, 2025', pokemon)]));

    expect(releases).toContainEqual({ dexNr, form: null, releasedOn: '2025-06-01' });
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining(warning));
  });

  it.each(['TBA', 'tbd (summer)'])('skips rows with an unscheduled %s date and warns', (date) => {
    const releases = parseDynamaxReleases(dynamaxPage([row(date, '{{MSP/GO|0483|Dialga}}')]));

    expect(releases.some((r) => r.dexNr === 483)).toBe(false);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining(`"${date}"`));
  });

  it.each(['Sometime 2026', '2026-06-01', 'Foo 1, 2026'])(
    'throws on a row with an unreadable %s date',
    (date) => {
      expect(() =>
        parseDynamaxReleases(dynamaxPage([row(date, '{{MSP/GO|0483|Dialga}}')]))
      ).toThrow(/unreadable release date/);
    }
  );

  it('reads inline cells and cells wrapped onto following lines', () => {
    const releases = parseDynamaxReleases(
      dynamaxPage([
        '|- style=background:#FFF\n| Mar 1, 2026 || {{MSP/GO|0129|Magikarp}} || Notes.',
        '|- style=background:#FFF\n| Apr 1, 2026\n| {{MSP/GO|0237|Hitmontop}}\n{{MSP/GO|0349|Feebas}}\n| Notes.',
      ])
    );

    expect(releases).toEqual(
      expect.arrayContaining([
        { dexNr: 129, form: null, releasedOn: '2026-03-01' },
        { dexNr: 237, form: null, releasedOn: '2026-04-01' },
        { dexNr: 349, form: null, releasedOn: '2026-04-01' },
      ])
    );
  });

  it.each([
    ['too few cells', '|- style=background:#FFF\n| {{MSP/GO|0483|Dialga}}'],
    [
      'a rowspan date',
      '|- style=background:#FFF\n| rowspan=2 | Nov 6, 2026\n| {{MSP/GO|0483|Dialga}}\n| Notes.',
    ],
  ])('throws on a row with %s', (_, unexpectedRow) => {
    expect(() => parseDynamaxReleases(dynamaxPage([unexpectedRow]))).toThrow(
      /unexpected release row layout/
    );
  });

  it.each(['[[Dialga]]', ''])(
    'throws on a row whose Pokemon cell %j has no sprite code',
    (pokemon) => {
      expect(() => parseDynamaxReleases(dynamaxPage([row('Jun 1, 2025', pokemon)]))).toThrow(
        /no Pokemon sprite in release row/
      );
    }
  );

  it('dates a row with no GO sprite from its other sprite templates, and warns', () => {
    const releases = parseDynamaxReleases(dynamaxPage([row('Jun 1, 2025', '{{MSP|0483|Dialga}}')]));

    expect(releases).toContainEqual({ dexNr: 483, form: null, releasedOn: '2025-06-01' });
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringMatching(/"Jun 1, 2025" dates non-GO sprites \{\{MSP\|0483\|Dialga\}\}/)
    );
  });

  it('dates every code in a row that mixes GO and other sprites, warning about the others', () => {
    const releases = parseDynamaxReleases(
      dynamaxPage([row('Jun 1, 2025', '{{MSP/GO|0483|Dialga}}{{MSP/HOME|0484|Palkia}}')])
    );

    expect(releases).toEqual(
      expect.arrayContaining([
        { dexNr: 483, form: null, releasedOn: '2025-06-01' },
        { dexNr: 484, form: null, releasedOn: '2025-06-01' },
      ])
    );
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringMatching(/dates non-GO sprites \{\{MSP\/HOME\|0484\|Palkia\}\}\.$/)
    );
  });

  it('dates a GO-only row without warning', () => {
    parseDynamaxReleases(dynamaxPage([row('Jun 1, 2025', '{{MSP/GO|0483|Dialga}}')]));

    expect(console.warn).not.toHaveBeenCalled();
  });

  it('throws when far fewer species than expected are parsed', () => {
    expect(() => parseDynamaxReleases(dynamaxPage([], 20))).toThrow(
      /only 20 Dynamax species parsed/
    );
  });

  it('throws when the section has no release table', () => {
    const page = '==List of Pokémon capable of Dynamaxing by release date==\nNo table here.';

    expect(() => parseDynamaxReleases(page)).toThrow(/release table not found/);
  });
});

describe('parseGigantamaxReleases', () => {
  it('reads only the released table and strips the GMax suffix', () => {
    const releases = parseGigantamaxReleases(
      availabilityPage([
        row('Mar 28, 2026', '{{MSP/GO|0025GMax|Pikachu}}'),
        row('Jun 1, 2026', '{{MSP/GO|0892GMax|Urshifu}}{{MSP/GO|0892RGMax|Urshifu}}'),
        row('Nov 6, 2026', '{{MSP/GO|0884GMax|Duraludon}}'),
      ])
    );

    expect(releases).toEqual(
      expect.arrayContaining([
        { dexNr: 25, form: null, releasedOn: '2026-03-28' },
        { dexNr: 892, form: 'SINGLE_STRIKE', releasedOn: '2026-06-01' },
        { dexNr: 892, form: 'RAPID_STRIKE', releasedOn: '2026-06-01' },
        { dexNr: 884, form: null, releasedOn: '2026-11-06' },
      ])
    );
    // Unreleased-table (Eevee) and other-section (Venusaur Mega, Farfetch'd)
    // Pokemon are excluded.
    expect(releases.some((r) => [133, 3, 83].includes(r.dexNr))).toBe(false);
    expect(releases).toHaveLength(19);
  });

  it("reads Toxtricity's single Gigantamax code as the whole species without warning", () => {
    const releases = parseGigantamaxReleases(
      availabilityPage([row('Nov 16, 2024', '{{MSP/GO|0849GMax|Toxtricity}}')])
    );

    expect(releases).toContainEqual({ dexNr: 849, form: null, releasedOn: '2024-11-16' });
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('throws on a non-Gigantamax code in the release table', () => {
    expect(() =>
      parseGigantamaxReleases(availabilityPage([row('Mar 28, 2026', '{{MSP/GO|0025|Pikachu}}')]))
    ).toThrow(/"0025" in the Gigantamax table isn't a GMax code/);
  });

  it('throws when far fewer species than expected are parsed', () => {
    expect(() => parseGigantamaxReleases(availabilityPage([], 3))).toThrow(
      /only 3 Gigantamax species parsed/
    );
  });
});

describe('parseUnreleasedForms', () => {
  function parse(options: Parameters<typeof speciesSections>[0]) {
    return parseUnreleasedForms(availabilityPage([], 15, speciesSections(options)));
  }

  it('reads MSP/GO, plain MSP and MS codes, including form= arguments', () => {
    expect(
      parse({
        unreleasedForms: [
          '{{MSP/GO|0555Z|Darmanitan}}',
          '{{MSP/GO|0666Fan|Vivillon}}',
          '{{MSP|0658|form=A|Greninja}}',
          '{{MSP|0999|Gimmighoul}}',
          '{{MS|0800|form=U|Necrozma (GO)}}',
          '{{MS|0893|form=D|Zarude (GO)}}',
        ],
      })
    ).toEqual([
      { dexNr: 555, formCode: 'Z' },
      { dexNr: 666, formCode: 'Fan' },
      { dexNr: 658, formCode: 'A' },
      { dexNr: 999, formCode: '' },
      { dexNr: 800, formCode: 'U' },
      { dexNr: 893, formCode: 'D' },
    ]);
  });

  it('ignores the unreleased species table and commented-out codes', () => {
    const forms = parse({
      unreleased: [901, 902],
      unreleasedForms: ['{{MSP/GO|0648P|Meloetta}}', '<!--{{MSP/GO|0555Z|Darmanitan}}-->'],
    });

    expect(forms).toEqual([{ dexNr: 648, formCode: 'P' }]);
  });

  it('returns nothing for an empty table', () => {
    expect(parse({ unreleasedForms: [] })).toEqual([]);
  });

  it('throws when the forms table is gone', () => {
    const page = availabilityPage([]).replace('yet to be made available', 'all released');

    expect(() => parseUnreleasedForms(page)).toThrow(/unreleased forms table not found/);
  });

  it('throws when the intro has no table after it', () => {
    const species = speciesSections();
    const intro = species.indexOf('yet to be made available');
    const page = availabilityPage([], 15, species.slice(0, species.indexOf('\n', intro)));

    expect(() => parseUnreleasedForms(page)).toThrow(/release table not found/);
  });
});

describe('parseSpeciesReleases', () => {
  function parse(options: Parameters<typeof speciesSections>[0]) {
    return parseSpeciesReleases(availabilityPage([], 15, speciesSections(options)));
  }

  it('dates every species in the date table and ignores the other tables', () => {
    const releases = parse({});

    expect(releases).toHaveLength(900);
    expect(releases).toContainEqual({ dexNr: 1, formCode: '', releasedOn: '2016-07-06' });
    // The unreleased-forms table's Gimmighoul (0999Z) isn't read as a species.
    expect(releases.some((r) => r.dexNr === 999)).toBe(false);
  });

  it('counts species in a commented-out row as listed for the gap check', () => {
    const releases = parse({
      rows: [
        `<!--${row('Nov 14, 2026', '{{MSP/GO|0902|Basculegion}}')}-->`,
        row('Jan 1, 2020', '{{MSP/GO|0903|Sneasler}}'),
      ],
    });

    expect(releases.some((r) => r.dexNr === 902)).toBe(false);
    expect(releases).toContainEqual({ dexNr: 903, formCode: '', releasedOn: '2020-01-01' });
  });

  it('ignores a commented-out row', () => {
    const releases = parse({
      rows: [`<!--${row('Jan 1, 2020', '{{MSP/GO|0901|Ursaluna}}')}-->`],
    });

    expect(releases.some((r) => r.dexNr === 901)).toBe(false);
  });

  it('keeps form letters and the earliest date per species and form', () => {
    const releases = parse({
      rows: [
        row('Jun 28, 2019', '{{MSP/GO|0019A|Rattata}}'),
        row('Mar 1, 2020', '{{MSP/GO|0019A|Rattata}}{{MSP/GO|0902|Basculegion}}'),
        row('Jan 1, 2020', '{{MSP/GO|0902 f|Basculegion}}'),
      ],
    });

    expect(releases).toEqual(
      expect.arrayContaining([
        { dexNr: 19, formCode: '', releasedOn: '2016-07-06' },
        { dexNr: 19, formCode: 'A', releasedOn: '2019-06-28' },
        { dexNr: 902, formCode: '', releasedOn: '2020-01-01' },
      ])
    );
    expect(releases.filter((r) => r.dexNr === 902)).toHaveLength(1);
  });

  it('keeps announced debuts, reading the first date of a multi-date cell', () => {
    const releases = parse({
      rows: [row('Nov 14, 2026/Dec 11, 2026/May 3, 2027', '{{MSP/GO|0902|Basculegion}}')],
    });

    expect(releases).toContainEqual({ dexNr: 902, formCode: '', releasedOn: '2026-11-14' });
  });

  it('counts a species in a TBA/TBD row as listed without dating it', () => {
    const releases = parse({ rows: [row('TBA', '{{MSP/GO|0902|Basculegion}}')] });

    expect(releases.some((r) => r.dexNr === 902)).toBe(false);
  });

  it('reads a regional form given as a named form parameter', () => {
    const releases = parse({ rows: [row('Mar 1, 2022', '{{MSP/GO|0222|form=G|Corsola}}')] });

    expect(releases).toContainEqual({ dexNr: 222, formCode: 'G', releasedOn: '2022-03-01' });
  });

  it('accepts MSP, MSP/GO, MS and MSP/HOME templates in the unreleased list', () => {
    expect(() => parse({ unreleased: [901, 902, 903, 904] })).not.toThrow();
  });

  it('accepts a commented-out MS row as listed', () => {
    expect(() =>
      parse({
        rows: [
          row('Jan 1, 2020', '{{MSP/GO|0903|Sneasler}}'),
          '<!--' + row('TBA', '{{MS|0902|Basculegion (GO)}}') + '-->',
        ],
      })
    ).not.toThrow();
  });

  it('counts an MS sprite in a live TBA row as listed without dating it', () => {
    const releases = parse({
      rows: [
        row('Jan 1, 2020', '{{MSP/GO|0903|Sneasler}}'),
        row('TBA', '{{MS|0902|Basculegion (GO)}}'),
      ],
    });

    expect(releases.some((r) => r.dexNr === 902)).toBe(false);
  });

  it('counts MSP/HOME sprites in a TBA row and a commented-out row as listed', () => {
    const releases = parse({
      rows: [
        row('Jan 1, 2020', '{{MSP/GO|0904|Ursaluna}}'),
        row('TBA', '{{MSP/HOME|0902|Basculegion}}'),
        '<!--' + row('TBA', '{{MSP/HOME|0903|Sneasler}}') + '-->',
      ],
    });

    expect(releases.some((r) => r.dexNr === 902 || r.dexNr === 903)).toBe(false);
  });

  it('throws when a species is neither dated nor listed as unreleased', () => {
    expect(() =>
      parse({ rows: [row('Jan 1, 2020', '{{MSP/GO|0905|Overqwil}}')], unreleased: [901, 903] })
    ).toThrow(/species 902, 904 are neither dated nor listed as unreleased/);
  });

  it('throws when far fewer species than expected are dated', () => {
    expect(() => parse({ fillerCount: 500, unreleased: [] })).toThrow(
      /only 500 dated species parsed/
    );
  });
});

describe('parseMegaReleases', () => {
  function parse(rows: string[], fillerCount?: number) {
    return parseMegaReleases(availabilityPage([], 15, undefined, megaSection(rows, fillerCount)));
  }

  it('maps Mega and Primal codes to their form suffixes', () => {
    const releases = parse([
      row('Aug 27, 2020', '{{MSP/GO|0006MX|Charizard}}{{MSP/GO|0006MY|Charizard}}'),
      row('Feb 18, 2023', '{{MSP/GO|0382P|Kyogre}}'),
      row('Sep 18, 2020', '{{MSP/GO|0018M|Pidgeot}}'),
      row('Mar 1, 2027', '{{MSP/GO|0445MZ|Garchomp}}'),
    ]);

    expect(releases).toEqual(
      expect.arrayContaining([
        { dexNr: 445, form: 'MEGA_Z', releasedOn: '2027-03-01' },
        { dexNr: 6, form: 'MEGA_X', releasedOn: '2020-08-27' },
        { dexNr: 6, form: 'MEGA_Y', releasedOn: '2020-08-27' },
        { dexNr: 382, form: 'PRIMAL', releasedOn: '2023-02-18' },
        { dexNr: 18, form: 'MEGA', releasedOn: '2020-09-18' },
      ])
    );
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('keeps the earliest date and announced future releases', () => {
    const releases = parse([
      row('Jul 18, 2026', '{{MSP/GO|0026MX|Raichu}}'),
      row('Jan 1, 2025', '{{MSP/GO|0026MX|Raichu}}'),
      row('Oct 31, 2026', '{{MSP/GO|0609M|Chandelure}}'),
    ]);

    expect(releases.filter((r) => r.dexNr === 26)).toEqual([
      { dexNr: 26, form: 'MEGA_X', releasedOn: '2025-01-01' },
    ]);
    expect(releases).toContainEqual({ dexNr: 609, form: 'MEGA', releasedOn: '2026-10-31' });
  });

  it('dates an announced Mega with only an MSP/HOME sprite, and warns', () => {
    const releases = parse([row('Nov 28, 2026', '{{MSP/HOME|0036M|Clefable}}')]);

    expect(releases).toContainEqual({ dexNr: 36, form: 'MEGA', releasedOn: '2026-11-28' });
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringMatching(/non-GO sprites \{\{MSP\/HOME\|0036M\|Clefable\}\}/)
    );
  });

  it('dates an announced Mega with only an MS/HOME sprite, and warns', () => {
    const releases = parse([
      row(
        'Jan 9, 2027',
        '{{MS/HOME|0478M|Froslass}} || Mega {{GO|Froslass}} will be released for Froslass Super Mega Raid Day.'
      ),
    ]);

    expect(releases).toContainEqual({ dexNr: 478, form: 'MEGA', releasedOn: '2027-01-09' });
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringMatching(/non-GO sprites \{\{MS\/HOME\|0478M\|Froslass\}\}/)
    );
  });

  it('ignores the MSP/HOME "yet to be released" table', () => {
    const releases = parse([]);

    expect(releases).toHaveLength(40);
    expect(releases.some((r) => r.dexNr === 36 || r.dexNr === 359)).toBe(false);
  });

  it('throws on an unmapped code rather than dating every Mega of the species', () => {
    expect(() => parse([row('Mar 1, 2027', '{{MSP/GO|0978DM|Tatsugiri}}')])).toThrow(
      /no Mega mapping for "0978DM"/
    );
  });

  it('throws when far fewer species than expected are parsed', () => {
    expect(() => parse([], 10)).toThrow(/only 10 Mega species parsed/);
  });
});

describe('stripComments', () => {
  it('removes single- and multi-line HTML comments', () => {
    expect(stripComments('a<!-- one -->b<!--\ntwo\n-->c')).toBe('abc');
  });

  it('treats an unclosed comment as running to the end, as MediaWiki does', () => {
    expect(stripComments('a<!-- one -->b<!-- never closed\n{{row|1}}')).toBe('ab');
  });
});

describe('templateCalls', () => {
  it('splits top-level arguments, keeping nested templates and links whole', () => {
    expect(
      templateCalls('x {{row|1|{{MSP/GO|0001 s|A}}|[[Link|text]]|n=v}} y {{row|2}}', 'row')
    ).toEqual([['1', '{{MSP/GO|0001 s|A}}', '[[Link|text]]', 'n=v'], ['2']]);
  });

  it('ignores templates with other names', () => {
    expect(templateCalls('{{other|1}}{{rows|2}}', 'row')).toEqual([]);
  });

  it('throws when unbalanced brackets run one call into the next', () => {
    expect(() => templateCalls('{{row|1|[[Link|text\n{{row|2|x}}]]}}', 'row')).toThrow(
      /unbalanced brackets in \{\{row\|1[\s\S]*ran into the next call/
    );
  });

  it('throws on a closer that does not match its opener', () => {
    expect(() => templateCalls('{{row|1|[[Link}}|x}}', 'row')).toThrow(
      /unbalanced brackets in \{\{row\|1…\}\}: unexpected \}\}/
    );
    expect(() => templateCalls('{{row|1|{{tt|x]]|y}}', 'row')).toThrow(/unexpected \]\]/);
  });

  it('throws on an orphan ]]', () => {
    expect(() => templateCalls('{{row|1|x]]|y}}', 'row')).toThrow(/unexpected \]\]/);
  });

  it('throws on an unclosed template', () => {
    expect(() => templateCalls('{{row|1|{{tt|x}}', 'row')).toThrow(/unclosed \{\{row\}\}/);
  });
});

describe('parseShinyReleases', () => {
  it("reads codes from both cells with the family row's first date", () => {
    const releases = parseShinyReleases(
      shinyPage([
        shinyRow({
          dex: 1,
          family: 'Bulbasaur',
          encounter: ['0001 s|Bulbasaur|shadow=yes', '0003GMax s'],
          evolution: ['0003M s'],
          date: 'March 25, 2018',
        }),
      ])
    );

    expect(releases).toEqual(
      expect.arrayContaining([
        { dexNr: 1, formCode: '', dynamax: false, releasedOn: '2018-03-25' },
        { dexNr: 3, formCode: 'GMax', dynamax: false, releasedOn: '2018-03-25' },
        { dexNr: 3, formCode: 'M', dynamax: false, releasedOn: '2018-03-25' },
      ])
    );
  });

  it('reads the positional date cell when a row has no datesort', () => {
    const releases = parseShinyReleases(
      shinyPage([
        shinyRow({
          dex: 808,
          family: 'Meltan',
          encounter: ['0808 s'],
          evolution: ['0809 s'],
          date: 'February 5, 2019',
          dateSort: false,
        }),
      ])
    );

    expect(releases).toContainEqual({
      dexNr: 809,
      formCode: '',
      dynamax: false,
      releasedOn: '2019-02-05',
    });
  });

  it('flags every code in a row with a shiny Dynamax member', () => {
    const releases = parseShinyReleases(
      shinyPage([
        shinyRow({
          dex: 1,
          family: 'Bulbasaur',
          encounter: ['0001 s|Bulbasaur|dynamax=yes', '0003 s'],
          date: 'March 25, 2018',
        }),
      ])
    );

    expect(releases.filter((r) => r.dexNr === 1 || r.dexNr === 3).map((r) => r.dynamax)).toEqual([
      true,
      true,
    ]);
  });

  it('ignores commented-out rows and dates', () => {
    const releases = parseShinyReleases(
      shinyPage([
        `{{lop/shiny/GO|0624|Pawniard|{{MSP/GO|size=80|0624 s|Pawniard}}||<!--November 21, 2026 -->November 14, 2022|Event|0.2%}}`,
      ])
    );

    // The page's commented-out Zorua placeholder row isn't listed.
    expect(releases.some((r) => r.dexNr === 570)).toBe(false);
    expect(releases).toContainEqual({
      dexNr: 624,
      formCode: '',
      dynamax: false,
      releasedOn: '2022-11-14',
    });
  });

  it('keeps the earliest date for a code listed in more than one row', () => {
    const releases = parseShinyReleases(
      shinyPage([
        shinyRow({ dex: 25, family: 'Pikachu', encounter: ['0026 s'], date: 'August 9, 2017' }),
        shinyRow({ dex: 26, family: 'Raichu', encounter: ['0026 s'], date: 'March 3, 2026' }),
      ])
    );

    expect(releases.filter((r) => r.dexNr === 26)).toEqual([
      { dexNr: 26, formCode: '', dynamax: false, releasedOn: '2017-08-09' },
    ]);
  });

  it('skips a row with an unscheduled date and warns', () => {
    const releases = parseShinyReleases(
      shinyPage([shinyRow({ dex: 570, family: 'Zorua', encounter: ['0570 s'], date: 'TBA' })])
    );

    expect(releases.some((r) => r.dexNr === 570)).toBe(false);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('Zorua'));
  });

  it('dates an announced shiny with only MSP/HOME sprites, and warns', () => {
    const releases = parseShinyReleases(
      shinyPage([
        '{{lop/shiny/GO|0772|Type: Null|{{MSP/HOME|0772 s|Type: Null}}' +
          '<!--{{MSP/GO|size=80|0772 s|Type: Null}}-->|{{MSP/HOME|0773 s|Silvally}}' +
          '<!--{{MSP/GO|size=80|0773 s|Silvally}}-->|February 19, 2027|' +
          '[https://pokemongo.com/en/gotour Pokémon GO Tour: Alola]|5%|}}',
      ])
    );

    expect(releases.filter((r) => r.dexNr === 772 || r.dexNr === 773)).toEqual([
      { dexNr: 772, formCode: '', dynamax: false, releasedOn: '2027-02-19' },
      { dexNr: 773, formCode: '', dynamax: false, releasedOn: '2027-02-19' },
    ]);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('shiny Type: Null dates non-GO sprites 0772 s, 0773 s')
    );
  });

  it('skips a non-GO sprite beside GO sprites unless a note gives it a date', () => {
    const froslass = (note: string) =>
      parseShinyReleases(
        shinyPage([
          '{{lop/shiny/GO|0361|Snorunt|{{MSP/GO|size=80|0361 s|Snorunt}}' +
            '{{MSP/GO|size=80|0478 s|Froslass}}|{{MSP/HOME|0478M s|Froslass}}|' +
            `December 22, 2017 <small>(Snorunt)</small><br>${note} <small>(Mega Froslass)</small>|Event}}`,
        ])
      ).filter((r) => r.dexNr === 478);

    expect(froslass('TBA')).toEqual([
      { dexNr: 478, formCode: '', dynamax: false, releasedOn: '2017-12-22' },
    ]);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('shiny Snorunt skips non-GO sprites 0478M s')
    );
    expect(froslass('January 10, 2027')).toContainEqual({
      dexNr: 478,
      formCode: 'M',
      dynamax: false,
      releasedOn: '2027-01-10',
    });
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('shiny Snorunt dates non-GO sprites 0478M s')
    );
  });

  it('ignores a non-GO sprite repeating a GO code in the same row', () => {
    const releases = parseShinyReleases(
      shinyPage([
        '{{lop/shiny/GO|0361|Snorunt|{{MSP/GO|size=80|0361 s|Snorunt}}|' +
          '{{MSP/HOME|0361 s|Snorunt}}|December 22, 2017|Event}}',
      ])
    );

    expect(releases.filter((r) => r.dexNr === 361)).toEqual([
      { dexNr: 361, formCode: '', dynamax: false, releasedOn: '2017-12-22' },
    ]);
    expect(console.warn).not.toHaveBeenCalledWith(expect.stringContaining('non-GO'));
  });

  it('throws on an unreadable date', () => {
    expect(() =>
      parseShinyReleases(
        shinyPage([shinyRow({ dex: 1, family: 'Bulbasaur', encounter: ['0001 s'], date: 'Soon' })])
      )
    ).toThrow(/unreadable shiny date "Soon/);
  });

  it('throws on a row with no Pokemon codes or too few arguments', () => {
    expect(() =>
      parseShinyReleases(shinyPage(['{{lop/shiny/GO|0001|Bulbasaur|||March 25, 2018|Event}}']))
    ).toThrow(/no Pokemon sprite in shiny row for Bulbasaur/);
    expect(() => parseShinyReleases(shinyPage(['{{lop/shiny/GO|0001|Bulbasaur}}']))).toThrow(
      /unexpected shiny row layout/
    );
  });

  it('dates Gigantamax, Mega and Primal codes by their own noted shiny dates', () => {
    const releases = parseShinyReleases(
      shinyPage([
        shinyRow({
          dex: 4,
          family: 'Charmander',
          encounter: ['0004 s|Charmander', '0006 s|Charizard', '0006GMax s|Charizard'],
          evolution: ['0006MX s|Charizard', '0006MY s|Charizard'],
          date: 'May 19, 2018',
          notes: [
            { date: 'August 27, 2020', text: 'Mega Charizard X & Mega Charizard Y' },
            { date: 'October 26, 2024', text: 'Gigantamax Charizard' },
          ],
        }),
        shinyRow({
          dex: 382,
          family: 'Kyogre',
          encounter: ['0382 s|Kyogre'],
          evolution: ['0382P s|Kyogre'],
          date: 'March 14, 2019',
          notes: [{ date: 'February 18, 2023', text: 'Primal Kyogre' }],
        }),
      ])
    );
    const date = (dexNr: number, formCode: string) =>
      releases.find((r) => r.dexNr === dexNr && r.formCode === formCode)?.releasedOn;

    expect(date(6, '')).toBe('2018-05-19');
    expect(date(6, 'MX')).toBe('2020-08-27');
    expect(date(6, 'MY')).toBe('2020-08-27');
    expect(date(6, 'GMax')).toBe('2024-10-26');
    expect(date(382, 'P')).toBe('2023-02-18');
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('dates shiny Dynamax by a named note, else the family note, else the row date', () => {
    const releases = parseShinyReleases(
      shinyPage([
        shinyRow({
          dex: 236,
          family: 'Tyrogue',
          encounter: ['0236 s|Tyrogue|dynamax=yes', '0106 s|Hitmonlee', '0107 s|Hitmonchan'],
          date: 'August 1, 2019',
          notes: [
            { date: 'June 1, 2025', text: 'Dynamax' },
            { date: 'July 1, 2025', text: 'Dynamax Hitmonlee and Dynamax Hitmonchan' },
          ],
        }),
        shinyRow({
          dex: 1,
          family: 'Bulbasaur',
          encounter: ['0001 s|Bulbasaur|dynamax=yes'],
          date: 'March 25, 2018',
        }),
        shinyRow({
          dex: 7,
          family: 'Squirtle',
          encounter: ['0007 s|Squirtle'],
          date: 'July 8, 2018',
        }),
      ])
    );
    const dynamaxDate = (dexNr: number) =>
      releases.find((r) => r.dexNr === dexNr)?.dynamaxReleasedOn;

    expect(dynamaxDate(236)).toBe('2025-06-01');
    expect(dynamaxDate(106)).toBe('2025-07-01');
    expect(dynamaxDate(1)).toBe('2018-03-25');
    expect(dynamaxDate(7)).toBeUndefined();
  });

  it('keeps each earliest date for a Dynamax code listed in more than one row', () => {
    const releases = parseShinyReleases(
      shinyPage([
        shinyRow({
          dex: 25,
          family: 'Pikachu',
          encounter: ['0025 s|Pikachu|dynamax=yes', '0026 s|Raichu'],
          date: 'August 9, 2017',
          notes: [{ date: 'May 1, 2025', text: 'Dynamax' }],
        }),
        shinyRow({
          dex: 26,
          family: 'Raichu',
          encounter: ['0026 s|Raichu|dynamax=yes'],
          date: 'March 3, 2024',
        }),
      ])
    );

    expect(releases.filter((r) => r.dexNr === 26)).toEqual([
      {
        dexNr: 26,
        formCode: '',
        dynamax: true,
        releasedOn: '2017-08-09',
        dynamaxReleasedOn: '2024-03-03',
      },
    ]);
  });

  it("ignores notes that aren't Max or Mega, like Meganium by encounter", () => {
    const releases = parseShinyReleases(
      shinyPage([
        shinyRow({
          dex: 152,
          family: 'Chikorita',
          encounter: ['0152 s|Chikorita'],
          evolution: ['0154 s|Meganium'],
          date: 'March 1, 2018',
          notes: [{ date: 'March 3, 2026', text: 'Bayleef and Meganium by encounter' }],
        }),
      ])
    );

    expect(releases.find((r) => r.dexNr === 154)?.releasedOn).toBe('2018-03-01');
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('skips a note whose date is not a real month, keeping the row date', () => {
    const releases = parseShinyReleases(
      shinyPage([
        shinyRow({
          dex: 1,
          family: 'Bulbasaur',
          encounter: ['0001 s|Bulbasaur', '0003GMax s|Venusaur'],
          date: 'March 25, 2018',
          notes: [{ date: 'Smarch 26, 2024', text: 'Gigantamax Venusaur' }],
        }),
      ])
    );

    expect(releases.find((r) => r.formCode === 'GMax')?.releasedOn).toBe('2018-03-25');
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('warns about a note naming a Pokemon not in the row, keeping the row date', () => {
    const releases = parseShinyReleases(
      shinyPage([
        shinyRow({
          dex: 1,
          family: 'Bulbasaur',
          encounter: ['0001 s|Bulbasaur', '0003GMax s|Venusaur'],
          date: 'March 25, 2018',
          notes: [{ date: 'October 26, 2024', text: 'Gigantamax Venasaur' }],
        }),
      ])
    );

    expect(releases.find((r) => r.formCode === 'GMax')?.releasedOn).toBe('2018-03-25');
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('Venasaur'));
  });

  it('warns about a shorthand note list it can only partly read', () => {
    const releases = parseShinyReleases(
      shinyPage([
        shinyRow({
          dex: 4,
          family: 'Charmander',
          encounter: ['0004 s|Charmander'],
          evolution: ['0006MX s|Charizard', '0006MY s|Charizard'],
          date: 'May 19, 2018',
          notes: [{ date: 'August 27, 2020', text: 'Mega Charizard X & Y' }],
        }),
      ])
    );

    expect(releases.find((r) => r.formCode === 'MX')?.releasedOn).toBe('2020-08-27');
    expect(releases.find((r) => r.formCode === 'MY')?.releasedOn).toBe('2018-05-19');
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('"Y"'));
  });

  it('warns about a note for a form the row lacks, even when the Pokemon has another note', () => {
    parseShinyReleases(
      shinyPage([
        shinyRow({
          dex: 4,
          family: 'Charmander',
          encounter: ['0004 s|Charmander'],
          evolution: ['0006M s|Charizard'],
          date: 'May 19, 2018',
          notes: [
            { date: 'August 27, 2020', text: 'Mega Charizard' },
            { date: 'October 26, 2024', text: 'Gigantamax Charizard' },
          ],
        }),
      ])
    );

    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('"Gigantamax Charizard"'));
  });

  it("gives a regional row's own plain code its region letter, but not other species'", () => {
    const releases = parseShinyReleases(
      shinyPage([
        shinyRow({
          dex: 52,
          family: 'Meowth',
          form: 'Galarian Form',
          encounter: ['0052 s|Meowth'],
          evolution: ['0863 s|Perrserker'],
          date: 'August 20, 2021',
        }),
      ])
    );

    expect(releases).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ dexNr: 52, formCode: 'G' }),
        expect.objectContaining({ dexNr: 863, formCode: '' }),
      ])
    );
  });

  it('throws when far fewer families than expected are parsed', () => {
    expect(() => parseShinyReleases(shinyPage([], 50))).toThrow(/only 50 shiny families parsed/);
    expect(() => parseShinyReleases(shinyPage([], 400).replaceAll('{{MSP/GO|', '{{MSP|'))).toThrow(
      /only 0 shiny families have GO sprites/
    );
  });
});

describe('fetchWikitext', () => {
  interface StubResponse {
    ok: boolean;
    status: number;
    body: unknown;
    headers?: Record<string, string>;
  }

  /** Answers each request with the next response, repeating the last. */
  function stubFetch(...responses: [StubResponse, ...StubResponse[]]) {
    let call = 0;
    const fetchMock = vi.fn((_input: URL, _init?: RequestInit) => {
      const response = responses[Math.min(call++, responses.length - 1)];
      return Promise.resolve({
        ok: response.ok,
        status: response.status,
        statusText: response.ok ? 'OK' : 'Error',
        headers: new Headers(response.headers),
        json: () => Promise.resolve(response.body),
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  it("requests the page's wikitext from the MediaWiki API", async () => {
    const fetchMock = stubFetch({ ok: true, status: 200, body: { parse: { wikitext: 'text' } } });

    await expect(fetchWikitext('Dynamax (GO)')).resolves.toBe('text');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url.origin + url.pathname).toBe('https://bulbapedia.bulbagarden.net/w/api.php');
    expect(url.searchParams.get('action')).toBe('parse');
    expect(url.searchParams.get('page')).toBe('Dynamax (GO)');
    const headers = init?.headers as Record<string, string> | undefined;
    expect(headers?.['User-Agent']).toContain('go-gather');
  });

  it('throws when the request fails, without retrying a non-gateway error', async () => {
    const fetchMock = stubFetch({ ok: false, status: 404, body: {} });

    await expect(fetchWikitext('Dynamax (GO)')).rejects.toThrow(
      /failed to fetch "Dynamax \(GO\)": 404 Error$/
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  describe('gateway error retries', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it.each([502, 503, 504])(
      'retries a %i and returns the page once it recovers',
      async (status) => {
        const fetchMock = stubFetch(
          { ok: false, status, body: {} },
          { ok: true, status: 200, body: { parse: { wikitext: 'text' } } }
        );

        const result = fetchWikitext('Dynamax (GO)');
        await vi.advanceTimersByTimeAsync(10_000);

        await expect(result).resolves.toBe('text');
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(console.log).toHaveBeenCalledWith(
          `Bulbapedia: "Dynamax (GO)" returned ${String(status)}, retrying in 10s.`
        );
      }
    );

    it('cancels the failed response body before retrying', async () => {
      const cancel = vi.fn(() => Promise.resolve());
      let call = 0;
      vi.stubGlobal(
        'fetch',
        vi.fn(() =>
          Promise.resolve(
            call++ === 0
              ? {
                  ok: false,
                  status: 503,
                  statusText: 'Error',
                  headers: new Headers(),
                  body: { cancel },
                }
              : {
                  ok: true,
                  status: 200,
                  statusText: 'OK',
                  headers: new Headers(),
                  json: () => Promise.resolve({ parse: { wikitext: 'text' } }),
                }
          )
        )
      );

      const result = fetchWikitext('Dynamax (GO)');
      await vi.advanceTimersByTimeAsync(0);
      expect(cancel).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(10_000);

      await expect(result).resolves.toBe('text');
    });

    it('waits before each retry', async () => {
      const fetchMock = stubFetch(
        { ok: false, status: 503, body: {} },
        { ok: false, status: 503, body: {} },
        { ok: true, status: 200, body: { parse: { wikitext: 'text' } } }
      );

      const result = fetchWikitext('Dynamax (GO)');
      await vi.advanceTimersByTimeAsync(9_999);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(29_999);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(1);

      await expect(result).resolves.toBe('text');
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    it('gives up after three attempts with the last failure', async () => {
      const fetchMock = stubFetch({ ok: false, status: 503, body: {} });

      const result = fetchWikitext('Dynamax (GO)');
      const assertion = expect(result).rejects.toThrow(
        /failed to fetch "Dynamax \(GO\)": 503 Error$/
      );
      await vi.advanceTimersByTimeAsync(40_000);

      await assertion;
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    it('does not retry a Cloudflare-mitigated gateway error', async () => {
      const fetchMock = stubFetch({
        ok: false,
        status: 503,
        body: {},
        headers: { 'cf-mitigated': 'challenge' },
      });

      await expect(fetchWikitext('Dynamax (GO)')).rejects.toThrow(
        /503 Error \(blocked by Cloudflare: challenge\)$/
      );
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  it('names a Cloudflare block when the response is mitigated', async () => {
    stubFetch({ ok: false, status: 403, body: {}, headers: { 'cf-mitigated': 'challenge' } });

    await expect(fetchWikitext('Dynamax (GO)')).rejects.toThrow(
      /failed to fetch "Dynamax \(GO\)": 403 Error \(blocked by Cloudflare: challenge\)$/
    );
  });

  it('throws when the API returns an error instead of wikitext', async () => {
    stubFetch({
      ok: true,
      status: 200,
      body: { error: { info: "The page you specified doesn't exist." } },
    });

    await expect(fetchWikitext('Dynamax (GO)')).rejects.toThrow(/doesn't exist/);
  });

  describe('solver proxy fallback', () => {
    const BLOCK_MESSAGE =
      'Bulbapedia: failed to fetch "Dynamax (GO)": 403 Error (blocked by Cloudflare: challenge)';

    /** The page Chromium's JSON viewer produces, as seen from the solver proxy. */
    function viewerPage(escapedJson: string): string {
      return `<html><head><meta charset="utf-8"></head><body><pre>${escapedJson}</pre><div class="json-formatter-container"></div></body></html>`;
    }

    /** Bulbapedia blocks the direct request, then `proxy` answers. */
    function stubBlockThen(proxy: () => Promise<unknown>) {
      const fetchMock = vi.fn((input: URL, _init?: RequestInit) =>
        input.origin === 'https://bulbapedia.bulbagarden.net'
          ? Promise.resolve({
              ok: false,
              status: 403,
              statusText: 'Error',
              headers: new Headers({ 'cf-mitigated': 'challenge' }),
              json: () => Promise.resolve({}),
            })
          : proxy()
      );
      vi.stubGlobal('fetch', fetchMock);
      return fetchMock;
    }

    function proxyReply(body: unknown, status = 200) {
      return () =>
        Promise.resolve({
          status,
          text: () => Promise.resolve(typeof body === 'string' ? body : JSON.stringify(body)),
        });
    }

    function solved(page: string) {
      return proxyReply({
        status: 'ok',
        message: 'Challenge not detected!',
        solution: { status: 200, response: page },
      });
    }

    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it('stays direct when the flag is off', async () => {
      vi.stubEnv('SOLVER_PROXY_ENABLED', undefined);
      vi.stubEnv('FLARESOLVERR_ENABLED', undefined);
      const fetchMock = stubBlockThen(solved(viewerPage('{}')));

      await expect(fetchWikitext('Dynamax (GO)')).rejects.toThrow(new Error(BLOCK_MESSAGE));

      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('treats any flag value but "true" as off', async () => {
      vi.stubEnv('SOLVER_PROXY_ENABLED', 'false');
      const fetchMock = stubBlockThen(solved(viewerPage('{}')));

      await expect(fetchWikitext('Dynamax (GO)')).rejects.toThrow(new Error(BLOCK_MESSAGE));

      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('stays direct when the direct request succeeds', async () => {
      vi.stubEnv('SOLVER_PROXY_ENABLED', 'true');
      const fetchMock = stubFetch({ ok: true, status: 200, body: { parse: { wikitext: 'text' } } });

      await expect(fetchWikitext('Dynamax (GO)')).resolves.toBe('text');

      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("doesn't send errors that aren't a Cloudflare block to the solver proxy", async () => {
      vi.stubEnv('SOLVER_PROXY_ENABLED', 'true');
      const fetchMock = stubFetch({ ok: false, status: 404, body: {} });

      await expect(fetchWikitext('Dynamax (GO)')).rejects.toThrow(/404 Error$/);

      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('retries a block through the solver proxy at its default URL', async () => {
      vi.stubEnv('SOLVER_PROXY_ENABLED', 'true');
      const log = vi.spyOn(console, 'log');
      const fetchMock = stubBlockThen(solved(viewerPage('{"parse":{"wikitext":"text"}}')));

      await expect(fetchWikitext('Dynamax (GO)')).resolves.toBe('text');

      const [directUrl] = fetchMock.mock.calls[0];
      const [url, init] = fetchMock.mock.calls[1];
      expect(url.href).toBe('http://flaresolverr:8191/v1');
      expect(init?.method).toBe('POST');
      expect(JSON.parse(init?.body as string)).toEqual({
        cmd: 'request.get',
        url: directUrl.href,
        maxTimeout: 60_000,
      });
      expect(log).toHaveBeenCalledWith(
        'Bulbapedia: "Dynamax (GO)" blocked by Cloudflare, retrying via the solver proxy.'
      );
    });

    it('uses SOLVER_PROXY_URL when set', async () => {
      vi.stubEnv('SOLVER_PROXY_ENABLED', 'true');
      vi.stubEnv('SOLVER_PROXY_URL', 'http://127.0.0.1:9000');
      const fetchMock = stubBlockThen(solved(viewerPage('{"parse":{"wikitext":"text"}}')));

      await fetchWikitext('Dynamax (GO)');

      expect(fetchMock.mock.calls[1][0].href).toBe('http://127.0.0.1:9000/v1');
    });

    it('falls back to the legacy FLARESOLVERR_* names', async () => {
      vi.stubEnv('FLARESOLVERR_ENABLED', 'true');
      vi.stubEnv('FLARESOLVERR_URL', 'http://legacy:8191');
      const fetchMock = stubBlockThen(solved(viewerPage('{"parse":{"wikitext":"text"}}')));

      await expect(fetchWikitext('Dynamax (GO)')).resolves.toBe('text');

      expect(fetchMock.mock.calls[1][0].href).toBe('http://legacy:8191/v1');
    });

    it('prefers SOLVER_PROXY_* over the legacy names, treating blank as unset', async () => {
      vi.stubEnv('SOLVER_PROXY_ENABLED', '');
      vi.stubEnv('FLARESOLVERR_ENABLED', 'true');
      vi.stubEnv('SOLVER_PROXY_URL', 'http://byparr:8191');
      vi.stubEnv('FLARESOLVERR_URL', 'http://legacy:8191');
      const fetchMock = stubBlockThen(solved(viewerPage('{"parse":{"wikitext":"text"}}')));

      await expect(fetchWikitext('Dynamax (GO)')).resolves.toBe('text');

      expect(fetchMock.mock.calls[1][0].href).toBe('http://byparr:8191/v1');
    });

    it('accepts the flag in any case and uses the default for a blank URL', async () => {
      vi.stubEnv('SOLVER_PROXY_ENABLED', ' TRUE ');
      vi.stubEnv('SOLVER_PROXY_URL', '  ');
      const fetchMock = stubBlockThen(solved(viewerPage('{"parse":{"wikitext":"text"}}')));

      await expect(fetchWikitext('Dynamax (GO)')).resolves.toBe('text');

      expect(fetchMock.mock.calls[1][0].href).toBe('http://flaresolverr:8191/v1');
    });

    it('decodes the viewer page once, keeping text the wiki itself escaped', async () => {
      vi.stubEnv('SOLVER_PROXY_ENABLED', 'true');
      stubBlockThen(
        solved(
          viewerPage(
            '{"parse":{"wikitext":"&lt;!-- a &amp; b --&gt; &nbsp;x &amp;lt;/pre&amp;gt;"}}'
          )
        )
      );

      await expect(fetchWikitext('Dynamax (GO)')).resolves.toBe('<!-- a & b -->  x &lt;/pre&gt;');
    });

    it("reports the API's error from inside the viewer page", async () => {
      vi.stubEnv('SOLVER_PROXY_ENABLED', 'true');
      stubBlockThen(
        solved(viewerPage('{"error":{"info":"The page you specified doesn\'t exist."}}'))
      );

      await expect(fetchWikitext('Dynamax (GO)')).rejects.toThrow(
        /no wikitext returned for "Dynamax \(GO\)": The page you specified doesn't exist/
      );
    });

    it.each([
      [
        'its own error',
        proxyReply({ status: 'error', message: 'Error solving the challenge.' }, 500),
        'Error solving the challenge.',
      ],
      ['no solution', proxyReply({ status: 'ok' }), 'no solution returned'],
      ['an error with no message', proxyReply({ status: 'error' }), 'no solution returned'],
      [
        'a solution with no page',
        proxyReply({ status: 'ok', solution: {} }),
        'the page it returned has no JSON',
      ],
      [
        'a non-JSON reply, such as the wrong service',
        proxyReply('<html>Bad Gateway</html>', 502),
        '502 with a non-JSON reply from http://flaresolverr:8191, check SOLVER_PROXY_URL',
      ],
      ['a page with no JSON', solved('<html><body>Just a moment</body></html>'), 'has no JSON'],
      ['invalid JSON', solved(viewerPage('{not json')), 'has invalid JSON'],
      [
        'a connection failure',
        () =>
          Promise.reject(
            new TypeError('fetch failed', {
              cause: new Error('getaddrinfo ENOTFOUND flaresolverr'),
            })
          ),
        'getaddrinfo ENOTFOUND flaresolverr',
      ],
      ['a timeout', () => Promise.reject(new Error('aborted due to timeout')), 'aborted'],
    ])('names the block and the reason on %s', async (_label, proxy, reason) => {
      vi.stubEnv('SOLVER_PROXY_ENABLED', 'true');
      stubBlockThen(proxy);

      const error = await fetchWikitext('Dynamax (GO)').catch((err: unknown) => err as Error);

      expect((error as Error).message).toContain(`${BLOCK_MESSAGE}; solver proxy failed: `);
      expect((error as Error).message).toContain(reason);
    });
  });
});
