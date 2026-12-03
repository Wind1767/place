#!/usr/bin/env python3
"""Import extra objects from Web Dashers (allObjects.js + GJ_GameSheet*.png) into GDPlace.
Usage: import_objects.py <web-dashers-repo> <gdplace-project>"""
import json, subprocess, sys, re, os
from PIL import Image

wd, gp = sys.argv[1], sys.argv[2]
sheets_dir = f"{wd}/assets/ui-graphics/sheets"
objs = json.loads(subprocess.check_output(["node", "-e",
    'global.window={};require(process.argv[1]);console.log(JSON.stringify(window.allobjects()))',
    f"{wd}/assets/scripts/game/allObjects.js"]))
sheets = {}
for n in ["GJ_GameSheet", "GJ_GameSheet02", "GJ_GameSheet04"]:
    j = json.load(open(f"{sheets_dir}/{n}.json"))["frames"]
    sheets[n] = (j, Image.open(f"{sheets_dir}/{n}.png").convert("RGBA"))

def frame_image(name):
    for j, im in sheets.values():
        if name in j:
            f = j[name]
            r = f["frame"]; ss = f["spriteSourceSize"]; src = f["sourceSize"]
            w, h = (r["h"], r["w"]) if f["rotated"] else (r["w"], r["h"])
            crop = im.crop((r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"]))
            if f["rotated"]:
                crop = crop.rotate(90, expand=True)
            canvas = Image.new("RGBA", (src["w"], src["h"]), (0, 0, 0, 0))
            canvas.paste(crop, (ss["x"], ss["y"]))
            return canvas
    return None

objfile = f"{gp}/src/objects.json"
text = open(objfile).read()
have = {o["id"] for o in json.loads(text)}
CAT = {"solid": "blocks", "soliddeco": "blocks", "hazard": "spikes", "deco": "wd_deco"}
lines, added = [], {}
for k in sorted(objs, key=int):
    i, d = int(k), objs[k]
    t = d.get("type")
    if i in have or t not in CAT or i == 0:
        continue
    fr = d.get("frame")
    if not isinstance(fr, str):
        continue
    img = frame_image(fr)
    if img is None or img.size[0] < 2 or img.size[1] < 2:
        continue
    # web-dashers sheets are 2x (60px per block); GDPlace sprites are 4x (120px per block)
    img = img.resize((img.size[0] * 2, img.size[1] * 2), Image.LANCZOS)
    img.save(f"{gp}/public/gd/objects/main/{i}.png", optimize=True)
    Image.new("RGBA", (4, 4), (0, 0, 0, 0)).save(f"{gp}/public/gd/objects/detail/{i}.png")
    e = {"id": i, "offset_x": 0, "offset_y": 0, "tintable": bool(d.get("can_color")) or t == "deco" and False,
         "solid": t == "solid", "category": CAT[t], "lazy": True, "source": "web-dashers"}
    if t == "hazard":
        e.update({"nondeco": True, "danger": True})
    if t == "solid":
        e["nondeco"] = True
    added.setdefault(CAT[t], []).append(i)
    lines.append(e)
for cat, ids in added.items():   # first object of each new tab is its tab icon
    if cat == "wd_deco":
        next(e for e in lines if e["id"] == ids[0])["categoryIcon"] = True
body = text.rstrip()
assert body.endswith("]")
body = body[:-1].rstrip()
body += ",\n\n    // ---- imported from Web Dashers (see README credits) ----\n"
body += ",\n".join("    " + json.dumps(e) for e in lines) + "\n]\n"
open(objfile, "w").write(body)
print({k: len(v) for k, v in added.items()})
