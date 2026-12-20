"""Package already-built Ashen Crown files; never upload or deploy them."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import re

def archive(path, files, notes):
    with ZipFile(path, "w", compression=ZIP_DEFLATED, compresslevel=7) as z:
        for name, data in sorted([*( (name,src.read_bytes()) for name,src in files.items()), *notes.items()]):
            entry = ZipInfo(name, (1980,1,1,0,0,0))
            entry.external_attr = 0o100644 << 16
            z.writestr(entry,data,compress_type=ZIP_DEFLATED)
    with ZipFile(path) as z:
        if z.testzip() is not None:
            raise RuntimeError("ZIP verification failed: " + str(path))

parser=ArgumentParser()
parser.add_argument("--label", default="rc1")
parser.add_argument("--out", default="release")
opts=parser.parse_args()
if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,50}",opts.label):
    raise SystemExit("Invalid release label.")
out=Path(opts.out)
dist=Path("dist")
for file in ["index.html","Ashen-Crown.html","crest.svg"]:
    if not (dist/file).is_file():
        raise SystemExit("Run npm run build first.")
web={p.relative_to(dist).as_posix():p for p in dist.rglob("*")
     if p.is_file() and p.name not in {"Ashen-Crown.html",".gitkeep"} and not p.name.startswith(".")}
# Keep distribution independent of test fixtures; optional recordings need separate rights review.
web={name:src for name,src in web.items() if not name.startswith("audio/")}
intro=("Ashen Crown is a free single-player game.\n"
       "Move: WASD or arrow keys. F: interact. J: attack. K: guard. Esc: pause.\n"
       "Touch players can use the on-screen controls.\n"
       "Use Journey & saves in the pause menu to transfer your checkpoint.\n"
       "This package uses the game's synthesized soundtrack and effects.\n")
notes={
  "PLAY.txt":(intro+"\nFor hosted play, upload this ZIP as an HTML game; index.html is at the root.\n").encode(),
  "CREDITS.md":Path("docs/CREDITS.md").read_bytes(),
}
for name in ["@fontsource-variable/onest", "@fontsource/pixelify-sans", "vite"]:
    license_name = "LICENSE.md" if name == "vite" else "LICENSE"
    notes["licenses/"+name.split("/")[-1]+".txt"]=(Path("node_modules")/name/license_name).read_bytes()
out.mkdir(parents=True,exist_ok=True)
web_zip=out/f"Ashen-Crown-{opts.label}-web.zip"
offline_zip=out/f"Ashen-Crown-{opts.label}-offline.zip"
archive(web_zip,web,notes)
archive(offline_zip,{"Ashen-Crown.html":dist/"Ashen-Crown.html"},{
   **notes, "PLAY.txt":(intro+"\nExtract the ZIP, then open Ashen-Crown.html in your browser.\n").encode()
})
with (out/"SHA256SUMS.txt").open("w",encoding="utf-8") as f:
    for path in [web_zip,offline_zip]:
        print(sha256(path.read_bytes()).hexdigest()+"  "+path.name,file=f)
print(web_zip)
print(offline_zip)
