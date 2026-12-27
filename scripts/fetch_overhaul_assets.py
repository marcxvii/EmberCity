"""Download curated CC0 assets for Phase 3 Supplement Urban Art Overhaul.
Sources:
  - Poly Haven (CC0 1.0 Public Domain): PBR textures & lightweight urban/alley/shop props
  - Quaternius via trebeljahr/quaternius-showcase (CC0 1.0 Public Domain): sci-fi street accents
Writes docs/overhaul_assets_manifest.json for full license traceability.
"""
import json
import urllib.request
from pathlib import Path

ROOT = Path(r"E:\01_游戏娱乐\Three\ember-city")
TEX_DIR = ROOT / "public" / "textures" / "district"
PH_MOD_DIR = ROOT / "public" / "models" / "polyhaven"
QT_DIR = ROOT / "public" / "models" / "quaternius"
LOG_PATH = ROOT / "docs" / "overhaul_assets_manifest.json"
HEADERS = {"User-Agent": "EmberCityOverhaul/1.0 (CC0 asset fetcher)"}


def fetch_json(url: str):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read().decode("utf-8"))


def download_file(url: str, dest: Path):
    if dest.exists() and dest.stat().st_size > 512:
        return False
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=60) as r, open(dest, "wb") as f:
        f.write(r.read())
    return True


def download_ph_texture(asset_id: str, res: str = "1k"):
    data = fetch_json(f"https://api.polyhaven.com/files/{asset_id}")
    out_dir = TEX_DIR / asset_id
    out_dir.mkdir(parents=True, exist_ok=True)
    saved = {}
    for map_name in ["Diffuse", "Rough", "nor_gl"]:
        node = data.get(map_name, {}).get(res, {})
        fmt = node.get("jpg") or node.get("png")
        if fmt:
            ext = ".jpg" if "jpg" in node else ".png"
            dest = out_dir / f"{map_name.lower()}{ext}"
            download_file(fmt["url"], dest)
            saved[map_name] = f"textures/district/{asset_id}/{dest.name}"
    if not saved:
        return None
    print(f"[PH TEX OK] {asset_id} -> {list(saved.keys())}")
    return {
        "id": asset_id,
        "type": "texture",
        "license": "CC0 1.0 Public Domain",
        "source": f"https://polyhaven.com/a/{asset_id}",
        "resolution": res,
        "files": saved,
    }


def download_ph_model(asset_id: str, res: str = "1k"):
    data = fetch_json(f"https://api.polyhaven.com/files/{asset_id}")
    gb = data.get("gltf", {}).get(res, {}).get("gltf")
    if not gb:
        print(f"[PH SKIP] {asset_id}")
        return None
    out_dir = PH_MOD_DIR / asset_id
    out_dir.mkdir(parents=True, exist_ok=True)
    main_dest = out_dir / Path(gb["url"]).name
    download_file(gb["url"], main_dest)
    incs = gb.get("include", {})
    for rel, info in incs.items():
        download_file(info["url"], out_dir / rel)
    print(f"[PH MOD OK] {asset_id} (+{len(incs)} files)")
    return {
        "id": asset_id,
        "type": "model",
        "license": "CC0 1.0 Public Domain",
        "source": f"https://polyhaven.com/a/{asset_id}",
        "local": f"models/polyhaven/{asset_id}/{main_dest.name}",
    }


def download_quaternius(pack: str, filename: str):
    url = f"https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/{pack}/{filename}"
    dest = QT_DIR / pack / filename
    try:
        changed = download_file(url, dest)
        print(f"[QT {'OK' if changed else 'CACHED'}] {pack}/{filename} ({dest.stat().st_size // 1024} KB)")
        return {
            "id": f"quaternius_{pack}_{filename}",
            "type": "model",
            "license": "CC0 1.0 Public Domain",
            "source": f"https://github.com/trebeljahr/quaternius-showcase/tree/main/public/glb/{pack}",
            "local": f"models/quaternius/{pack}/{filename}",
        }
    except Exception as e:
        print(f"[QT ERR] {pack}/{filename}: {e}")
        return None


def main():
    manifest = []

    ph_textures = [
        "clay_roof_tiles_02",
        "grey_roof_tiles_02",
        "japanese_cedar_planks",
        "japanese_wooden_wall",
        "herringbone_pavement_02",
        "patterned_concrete_pavers_02",
        "japanese_stone_wall",
        "dark_wooden_planks",
    ]
    for tid in ph_textures:
        try:
            r = download_ph_texture(tid, "1k")
            if r:
                manifest.append(r)
        except Exception as e:
            print(f"[PH TEX ERR] {tid}: {e}")

    ph_models = [
        "exterior_aircon_unit",
        "modular_fire_escape",
        "modular_airduct_circular_01",
        "tool_cart",
        "worn_metal_rack",
        "old_tyre",
        "trashbag",
        "barrel_stove",
        "wooden_lantern_01",
        "wooden_bookshelf_worn",
        "boombox",
        "croissant",
        "carrot_cake",
        "brass_pot_01",
        "wooden_bowl_01",
        "chinese_stool",
        "planter_box_01",
        "wine_bottles_01",
        "spray_paint_bottles",
        "tire_pump",
        "caged_hanging_light",
        "CoffeeCart_01",
        "bar_chair_round_01",
        "street_lamp_02",
    ]
    for mid in ph_models:
        try:
            r = download_ph_model(mid, "1k")
            if r:
                manifest.append(r)
        except Exception as e:
            print(f"[PH MOD ERR] {mid}: {e}")

    qt_items = [
        ("cyberpunk_pack", "AC_Stacked.glb"),
        ("cyberpunk_pack", "Antenna_1.glb"),
        ("cyberpunk_pack", "Antenna_2.glb"),
        ("cyberpunk_pack", "Pipe_1.glb"),
        ("cyberpunk_pack", "Pipe_Corner.glb"),
        ("cyberpunk_pack", "TV_1.glb"),
        ("cyberpunk_pack", "TV_2.glb"),
        ("cyberpunk_pack", "Computer.glb"),
        ("cyberpunk_pack", "Computer_Large.glb"),
        ("cyberpunk_pack", "Tank.glb"),
        ("nature_pack", "PalmTree_1.glb"),
        ("nature_pack", "PalmTree_2.glb"),
    ]
    for pack, fname in qt_items:
        r = download_quaternius(pack, fname)
        if r:
            manifest.append(r)

    LOG_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"DONE: {len(manifest)} overhaul CC0 assets saved.")


if __name__ == "__main__":
    main()
