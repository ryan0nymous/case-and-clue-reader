"""
DEV/PROMO helper — NOT part of a real book build.

Swaps the pilot's suspect names for royal given names and rewrites a page or two so
every name on them is UNIQUE (no duplicates on a screenful) — for clean promo
screenshots. Backs the real book up to `<book>.bak` first.

    python scripts/seed-demo-names.py                 # seed pages 1 & 2 of the pilot
    python scripts/seed-demo-names.py 1 2 3           # seed the given page numbers
    python scripts/seed-demo-names.py --book public/content/other.book.json 5 6

RESTORE the real book afterwards with:  npm run book:build   (re-exports from the
pipeline), or copy the `.bak` back.
"""
import json, random, sys

MALE = [
 'Alexander','Albert','Alfred','Alfonso','Amadeus','Andrew','Anton','Archibald','Arthur','Augustus',
 'Baldwin','Bartholomew','Bernard','Boleslaw','Boris','Casimir','Charles','Christian','Christopher','Clovis',
 'Conrad','Constantine','Cyrus','Darius','David','Dmitri','Duncan','Edgar','Edmund','Edward',
 'Emeric','Eric','Ernest','Ferdinand','Francis','Frederick','Gaspard','George','Gerald','Godfrey',
 'Godwin','Gregory','Gustav','Haakon','Harald','Harold','Hektor','Henry','Herbert','Hugh',
 'Humbert','Ivan','James','Joachim','John','Josef','Julian','Karl','Kenneth','Konrad',
 'Ladislaus','Lancelot','Leopold','Lothair','Louis','Ludwig','Magnus','Malcolm','Manfred','Marcus',
 'Matthias','Maximilian','Michael','Mieszko','Nicholas','Norbert','Olaf','Oscar','Osric','Oswald',
 'Otto','Pedro','Peter','Philip','Ptolemy','Ragnar','Reginald','Richard','Robert','Roderick',
 'Roger','Roland','Rudolf','Sancho','Sebastian','Sigismund','Sigurd','Solomon','Stephen','Sverre',
 'Sweyn','Theobald','Theodore','Thibault','Tristan','Ulric','Valdemar','Victor','Vladimir','Wenceslas',
 'Wilhelm','William','Xerxes',
]
FEMALE = [
 'Adelaide','Adelheid','Agatha','Agnes','Alexandra','Alice','Amalia','Anastasia','Anne','Antoinette',
 'Astrid','Aurelia','Beatrice','Beatrix','Berengaria','Bertha','Blanche','Bridget','Brunhild','Camilla',
 'Caroline','Catherine','Cecilia','Charlotte','Clementine','Cleopatra','Constance','Cordelia','Cunigunde','Dagmar',
 'Desideria','Eleanor','Elfrida','Elizabeth','Emma','Estrid','Eudora','Eugenie','Euphemia','Frederica',
 'Genevieve','Geraldine','Gisela','Guinevere','Gwendolyn','Hedwig','Helena','Henrietta','Ingrid','Irene',
 'Isabella','Jadwiga','Joanna','Josephine','Juliana','Katarina','Leonor','Lucia','Ludmila','Luise',
 'Margaret','Margrethe','Maria','Marie','Mathilde','Matilda','Maud','Maxima','Mercedes','Ottilie',
 'Philippa','Ragnhild','Rosalind','Sancha','Sibylla','Sofia','Sonja','Sophia','Sophie','Tatiana',
 'Theodora','Thyra','Ursula','Victoria','Vittoria','Wilhelmina','Yolande','Ysabel','Zita','Zoe',
]


def main():
    args = sys.argv[1:]
    book_path = 'public/content/the-killer-isnt-name.book.json'
    if '--book' in args:
        i = args.index('--book'); book_path = args[i + 1]; del args[i:i + 2]
    pages = [int(a) for a in args] or [1, 2]

    # Interleave genders so EVERY page (not just the rewritten ones) shows a mix — the
    # low suspect indices, used by non-rewritten pages, must not be all one gender.
    seen, names = set(), []
    for n in MALE + FEMALE:
        if n not in seen:
            seen.add(n); names.append(n)
    random.seed(3); random.shuffle(names)
    N = len(names)

    import shutil
    shutil.copyfile(book_path, book_path + '.bak')

    b = json.load(open(book_path, encoding='utf-8'))
    existing = b['suspects']
    suspects = []
    for i in range(N):
        if i < len(existing):
            s = dict(existing[i]); s['name'] = names[i]
        else:
            s = {'id': f'demo-{i}', 'name': names[i]}
        suspects.append(s)
    b['suspects'] = suspects

    random.seed(11)
    grids = 0
    for pn in pages:
        for pg in b['pages']:
            if pg.get('pageNumber') == pn:
                for blk in pg.get('blocks', []):
                    if blk.get('type') == 'suspect-grid' and 'words' in blk:
                        idx = list(range(N)); random.shuffle(idx)
                        blk['words'] = idx
                        grids += 1

    json.dump(b, open(book_path, 'w', encoding='utf-8'), ensure_ascii=False)
    print(f'Seeded {N} unique royal names; rewrote {grids} grid page(s): {pages}.')
    print(f'Backup: {book_path}.bak  |  restore real book with: npm run book:build')


if __name__ == '__main__':
    main()
