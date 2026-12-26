"""Download curated CC0 urban PBR textures and props from Poly Haven for Phase 3 Tide District."""
import json
import urllib.request
from pathlib import Path

ROOT = Path(r"E:\01_游戏娱乐\Three\ember-city")
TEX_DIR = ROOT / "public" / "textures" / "district"
MOD_DIR = ROOT / "public" / "models" / "polyhaven"
LOG_PATH = ROOT / "docs" / "polyhaven_district_manifest.json"
HEADERS = {"User-Agent": "EmberCityTideDistrict/1.0 (CC0 asset fetcher)"}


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
    print(f"[TEX OK] {asset_id} -> {list(saved.keys())}")
    return {
        "id": asset_id,
        "type": "texture",
        "license": "CC0 1.0 (Poly Haven)",
        "source": f"https://polyhaven.com/a/{asset_id}",
        "resolution": res,
        "files": saved,
    }


def download_model(asset_id: str, res: str = "1k"):
    data = fetch_json(f"https://api.polyhaven.com/files/{asset_id}")
    gb = data.get("gltf", {}).get(res, {}).get("gltf")
    if not gb:
        print(f"[SKIP MOD] {asset_id}")
        return None
    out_dir = MOD_DIR / asset_id
    out_dir.mkdir(parents=True, exist_ok=True)
    main_dest = out_dir / Path(gb["url"]).name
    download_file(gb["url"], main_dest)
    incs = gb.get("include", {})
    for rel, info in incs.items():
        download_file(info["url"], out_dir / rel)
    print(f"[MOD OK] {asset_id} (+{len(incs)} files)")
    return {
        "id": asset_id,
        "type": "model",
        "license": "CC0 1.0 (Poly Haven)",
        "source": f"https://polyhaven.com/a/{asset_id}",
        "local": f"models/polyhaven/{asset_id}/{main_dest.name}",
    }


def main():
    manifest = []
    # Query reliable urban PBR texture sets (wet asphalt, brick, concrete, sidewalk pavers, metal siding, wood)
    tex_candidates = [
        "asphalt_02",
        "asphalt_01",
        "red_brick_03",
        "brick_wall_001",
        "concrete_wall_004",
        "corrugated_iron_02",
        "square_floor_pavers_01",
        "grey_plaster",
        "painted_plaster_wall",
        "painted_metal_shutter",
    ]
    for tid in tex_candidates:
        try:
            r = download_texture(tid, "1k")
            if r:
                manifest.append(r)
        except Exception as e:
            print(f"[TEX ERR] {tid}: {e}")

    model_candidates = [
        "wooden_crate_01",
        "wooden_crate_02",
        "metal_trash_can",
        "industrial_storage_rack",
        "cardboard_box_01",
        "ceramic_mug_01",
        "covered_car",
        "utility_box_01",
        "traffic_cone",
        "wooden_bar_stool_01",
        "cafe_chair_01",
        "bar_stool_01",
        "hanging_industrial_lamp_01",
        "potted_plant_03",
        "shrub_02",
    ]
    for mid in model_candidates:
        try:
            r = download_model(mid, "1k")
            if r:
                manifest.append(r)
        except Exception as e:
            print(f"[MOD ERR] {mid}: {e}")

    LOG_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"DONE: {len(manifest)} district Poly Haven assets.")


if __name__ == "__main__":
    main()
