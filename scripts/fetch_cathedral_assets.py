"""Fetch curated CC0 Cathedral textures, HDRI, and GLTF models from Poly Haven."""
import json
import urllib.request
from pathlib import Path

ROOT = Path(r"E:\01_游戏娱乐\Three\ember-city")
TEX_DIR = ROOT / "public" / "textures" / "cathedral"
MOD_DIR = ROOT / "public" / "models" / "polyhaven"
HDRI_DIR = ROOT / "public" / "textures" / "hdri"
LOG_PATH = ROOT / "docs" / "polyhaven_cathedral_manifest.json"
HEADERS = {"User-Agent": "EmberCityCathedral/1.0 (CC0 asset fetcher)"}

def fetch_json(url: str):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read().decode("utf-8"))

def download_file(url: str, dest: Path):
    if dest.exists() and dest.stat().st_size > 1024:
        return False
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=60) as r, open(dest, "wb") as f:
        f.write(r.read())
    return True

def download_texture(asset_id: str, res: str = "1k"):
    data = fetch_json(f"https://api.polyhaven.com/files/{asset_id}")
    out_dir = TEX_DIR / asset_id
    out_dir.mkdir(parents=True, exist_ok=True)
    saved = {}
    for map_name in ["Diffuse", "Rough", "nor_gl", "ao"]:
        node = data.get(map_name, {}).get(res, {})
        fmt = node.get("jpg") or node.get("png")
        if fmt:
            ext = ".jpg" if "jpg" in node else ".png"
            dest = out_dir / f"{map_name.lower()}{ext}"
            download_file(fmt["url"], dest)
            saved[map_name] = f"textures/cathedral/{asset_id}/{dest.name}"
    print(f"[TEX] {asset_id} -> {list(saved.keys())}")
    return {"id": asset_id, "type": "texture", "license": "CC0 1.0", "source": f"https://polyhaven.com/a/{asset_id}", "files": saved}

def download_model(asset_id: str, res: str = "1k"):
    data = fetch_json(f"https://api.polyhaven.com/files/{asset_id}")
    gb = data.get("gltf", {}).get(res, {}).get("gltf")
    if not gb:
        print(f"[SKIP] {asset_id}")
        return None
    out_dir = MOD_DIR / asset_id
    out_dir.mkdir(parents=True, exist_ok=True)
    main_dest = out_dir / Path(gb["url"]).name
    download_file(gb["url"], main_dest)
    incs = gb.get("include", {})
    for rel, info in incs.items():
        download_file(info["url"], out_dir / rel)
    print(f"[MOD] {asset_id} (+{len(incs)} files)")
    return {"id": asset_id, "type": "model", "license": "CC0 1.0", "source": f"https://polyhaven.com/a/{asset_id}", "local": f"models/polyhaven/{asset_id}/{main_dest.name}"}

def download_hdri(asset_id: str, res: str = "2k"):
    data = fetch_json(f"https://api.polyhaven.com/files/{asset_id}")
    e = data.get("hdri", {}).get(res, {}).get("hdr")
    if not e:
        return None
    dest = HDRI_DIR / f"{asset_id}_{res}.hdr"
    download_file(e["url"], dest)
    print(f"[HDRI] {asset_id}_{res}.hdr")
    return {"id": asset_id, "type": "hdri", "license": "CC0 1.0", "source": f"https://polyhaven.com/a/{asset_id}", "local": f"textures/hdri/{dest.name}"}

def main():
    manifest = []
    for h in ["blue_lagoon_night", "blaubeuren_night"]:
        try:
            r = download_hdri(h, "2k")
            if r: manifest.append(r)
        except Exception as ex:
            print(f"[ERR HDRI] {h}: {ex}")

    textures = [
        "white_sandstone_blocks_02",
        "sandstone_blocks_04",
        "marble_01",
        "slate_floor",
        "roof_slates_02",
        "cobblestone_pavement",
        "granite_tile",
        "dark_wood",
        "black_oak_veneer",
    ]
    for t in textures:
        try:
            manifest.append(download_texture(t, "1k"))
        except Exception as ex:
            print(f"[ERR TEX] {t}: {ex}")

    models = [
        "gothic_statue",
        "brass_candleholders",
        "wooden_candlestick",
        "lantern_chandelier_01",
        "street_lamp_01",
        "painted_wooden_bench",
        "marble_bust_01",
        "brass_vase_01",
        "planter_box_01",
    ]
    for m in models:
        try:
            r = download_model(m, "1k")
            if r: manifest.append(r)
        except Exception as ex:
            print(f"[ERR MOD] {m}: {ex}")

    LOG_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"DONE: {len(manifest)} cathedral Poly Haven assets.")

if __name__ == "__main__":
    main()
