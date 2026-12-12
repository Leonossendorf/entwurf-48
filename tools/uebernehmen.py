# Kopiert die gebaute Website in den Hauptordner des Repos (dort holt GitHub Pages sie ab) und raeumt alte gebaute Dateien weg.
import sys, pathlib, shutil
Q = pathlib.Path(__file__).resolve().parent.parent; F = pathlib.Path(sys.argv[1]); BLEIBT = {'quelle', 'tools', '.git', '.gitignore', '.nojekyll', 'CNAME', 'README.md', '_test'}
neu = {f.relative_to(F) for f in F.rglob('*') if f.is_file() and not f.name.startswith('_')}
weg = [f for f in Q.rglob('*') if f.is_file() and f.relative_to(Q).parts[0] not in BLEIBT and f.relative_to(Q) not in neu]
for f in weg: f.unlink()
n = 0
for r in neu:
    z = Q / r
    if not z.exists() or z.read_bytes() != (F / r).read_bytes(): z.parent.mkdir(parents=True, exist_ok=True); shutil.copyfile(F / r, z); n += 1
print('neu oder geaendert', n, 'entfernt', len(weg))
