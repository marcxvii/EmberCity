"""Download curated CC0 assets (HDRIs, PBR textures, and GLTF models) from Poly Haven API."""
import json
import os
import urllib.request
from pathlib import Path

ROOT = Path(r"E:\01_游戏娱乐\Three\ember-city")
TEX_DIR = ROOT / "public" / "textures"
MOD_DIR = ROOT / "public" / "models" / "polyhaven"
HDRI_DIR = ROOT / "public" / "textures" / "hdri"
LOG_PATH = ROOT / "docs" / "polyhaven_manifest.json"

HEADERS = {"User-Agent": "EmberCityVisualPrototype/1.0 (CC0 asset fetcher)"}

def fetch_json(url: str):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))

def download_file(url: str, dest: Path):
    if dest.exists() and dest.stat().st_size > 1024:
        return False
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=45) as r, open(dest, "wb") as f:
        f.write(r.read())
    return True

def download_gltf_asset(asset_id: str, res: str = "1k"):
    data = fetch_json(f"https://api.polyhaven.com/files/{asset_id}")
    gltf_block = data.get("gltf", {}).get(res, {}).get("gltf")
    if not gltf_block:
        print(f"[SKIP] {asset_id} no gltf/{res}")
        return None
    out_dir = MOD_DIR / asset_id
    out_dir.mkdir(parents=True, exist_ok=True)
    main_dest = out_dir / Path(gltf_block["url"]).name
    download_file(gltf_block["url"], main_dest)
    includes = gltf_block.get("include", {})
    for rel_path, info in includes.items():
        download_file(info["url"], out_dir / rel_path)
    print(f"[MODEL OK] {asset_id} -> {main_dest.name} (+{len(includes)} files)")
    return {
        "id": asset_id,
        "type": "model",
        "license": "CC0 1.0 (Poly Haven)",
        "source": f"https://polyhaven.com/a/{asset_id}",
        "resolution": res,
        "local": f"models/polyhaven/{asset_id}/{main_dest.name}",
    }

def download_texture_asset(asset_id: str, res: str = "1k"):
    data = fetch_json(f"https://api.polyhaven.com/files/{asset_id}")
    out_dir = TEX_DIR / asset_id
    out_dir.mkdir(parents=True, exist_ok=True)
    saved = {}
    for map_name in ["Diffuse", "Rough", "nor_gl"]:
        node = data.get(map_name, {}).get(res, {})
        fmt_entry = node.get("jpg") or node.get("png")
        if fmt_entry:
            ext = ".jpg" if "jpg" in node else ".png"
            dest = out_dir / f"{map_name.lower()}{ext}"
            download_file(fmt_entry["url"], dest)
            saved[map_name] = f"textures/{asset_id}/{dest.name}"
    print(f"[TEX OK] {asset_id} -> {list(saved.keys())}")
    return {
        "id": asset_id,
        "type": "texture",
        "license": "CC0 1.0 (Poly Haven)",
        "source": f"https://polyhaven.com/a/{asset_id}",
        "resolution": res,
        "files": saved,
    }

def download_hdri(asset_id: str, res: str = "2k"):
    data = fetch_json(f"https://api.polyhaven.com/files/{asset_id}")
    entry = data.get("hdri", {}).get(res, {}).get("hdr")
    if not entry:
        return None
    dest = HDRI_DIR / f"{asset_id}_{res}.hdr"
    download_file(entry["url"], dest)
    print(f"[HDRI OK] {asset_id}_{res}.hdr ({entry.get('size',0)//1024} KB)")
    return {
        "id": asset_id,
        "type": "hdri",
        "license": "CC0 1.0 (Poly Haven)",
        "source": f"https://polyhaven.com/a/{asset_id}",
        "resolution": res,
        "local": f"textures/hdri/{dest.name}",
    }

def main():
    manifest = []
    manifest.append(download_hdri("rooftop_night", "2k"))
    textures = [
        "american_walnut_veneer",
        "wood_floor",
        "beige_wall_001",
        "fabric_pattern_05",
        "fabric_pattern_07",
        "terrazzo_tiles",
    ]
    for tid in textures:
        try:
            manifest.append(download_texture_asset(tid, "1k"))
        except Exception as e:
            print(f"[TEX ERR] {tid}: {e}")

    models = [
        "mid_century_lounge_chair",
        "coffee_table_round_01",
        "potted_plant_01",
        "potted_plant_02",
        "potted_plant_04",
        "fern_02",
        "ceramic_vase_01",
        "ceramic_vase_02",
        "ceramic_vase_03",
        "brass_vase_02",
        "decorative_book_set_01",
        "book_encyclopedia_set_01",
        "tea_set_01",
        "alarm_clock_01",
        "desk_lamp_arm_01",
        "modern_ceiling_lamp_01",
        "hanging_picture_frame_02",
        "brass_candleholders",
        "vintage_electric_kettle",
        "throw_pillows_01",
        "Camera_01",
    ]
    for mid in models:
        try:
            item = download_gltf_asset(mid, "1k")
            if item:
                manifest.append(item)
        except Exception as e:
            print(f"[MODEL ERR] {mid}: {e}")

    LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(LOG_PATH, "w", encoding="utf-8") as f:
        json.dump([m for m in manifest if m], f, indent=2)
    print(f"DONE: {len([m for m in manifest if m])} assets recorded in {LOG_PATH}")

if __name__ == "__main__":
    main()
