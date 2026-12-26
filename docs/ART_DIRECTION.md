# Ember City — Art Direction & Spatial Blueprint

## 1. Visual Synthesis (From References 1–10)
- **Reference Group A (Ref 1–2: Stylized Tactile Interiors)**: Beveled chunky-yet-refined joinery, honey-oak floorboards, warm oat-cream plaster, terracotta/amber accent textiles, muted sage-teal kitchen cabinetry, glowing warm lamps casting pools of golden light across wood grain, miniature-diorama precision of trims, moldings, and lived-in props.
- **Reference Group B (Ref 3–6: Rain-Slicked Cyber Penthouse)**: Sweeping angled floor-to-ceiling panoramic window bay framed by dark architectural mullions; warm desk/pendant interior contrasting deep-indigo rainy cityscape; layered skyline with glowing window grids, sky-bridges, restrained neon accents, subtle flying traffic trails, glistening wet ledge & glass rain streaks.
- **Reference Group C (Ref 7–10: Journey & ABZÛ Poetic Scale)**: Strong aerial perspective and tonal layering separating near, mid, and far silhouettes; serene negative space in the night sky; a monumental distant **Gothic Cathedral** framed as a sacred silhouette with a luminous horizon veil, subtle rose-window amber glow, and soft vertical light shafts rising behind the twin spires.

## 2. Color System
| Role | Hex | Notes |
| --- | --- | --- |
| Warm Plaster Walls | `#d9ccbc` | Matte, roughness 0.88–0.94 |
| Honey Oak Flooring | `#a4734b` | Satin plank wood, roughness 0.44–0.56 |
| Espresso Walnut Trim | `#583926` | Desk, shelving, table frames, mullions trim |
| Linen Cream Fabric | `#e1d7c9` | Sofa & bed upholstery, sheen enabled |
| Terracotta Accent | `#be5f3c` | Throw blanket, pillows, ceramic accents |
| Muted Sage Teal | `#4b7874` | Kitchen cabinetry, retro-futuristic fridge |
| Brushed Warm Brass | `#c99d5e` | Lamps, faucets, handles, candle holder |
| Structural Mullions | `#1e2432` | Dark architectural steel |
| Night Sky Zenith | `#0a1226` | Deep nocturnal indigo |
| Horizon Mist Veil | `#3e5880` | Soft glowing indigo-slate atmosphere |
| City Warm Windows | `#f2b972` / `#ffcf8a` | 80% of lit skyline windows |
| City Cool Windows | `#9ec3e6` | 15% of lit skyline windows |
| Restrained Accents | `#c9697b` / `#55b8b4` | 5% max — subtle sky-signs & beacons |

## 3. Floor Plan (~84 m², 58th Floor Corner Penthouse)
- Width X: `-5.8 m` to `+5.8 m` (11.6 m)
- Depth Z: `-3.8 m` to `+3.8 m` (7.6 m), chamfered North panoramic prow (`Z = -3.8` center, angled wings meeting `Z = -2.5` at `X = ±5.8`).
- Ceiling height: `3.45 m`, dropped architectural walnut soffit frame at `3.05 m` with warm recessed cove lighting.
- **Entry Foyer** (`X: -0.2..+1.8, Z: +2.6..+3.8`): Spawn `(0.45, 1.62, 2.95)` facing straight across living room → panoramic window → cathedral.
- **Living Room** (`X: -2.2..+2.2, Z: -3.5..+1.9`): L-sectional sofa facing `-Z` (`Z = +0.35`, chaise west edge), oval travertine-walnut coffee table, textured rug, low built-in oak window seat, mid-century lounge armchair, arching brass floor lamp, lush potted plants.
- **Desktop Workspace** (`X: -5.4..-2.7, Z: -2.6..+0.0`): Curved walnut desk oriented to enjoy the angled west-north panoramic window, ultrawide monitor with glowing minimalist UI, articulated brass lamp, mechanical keyboard, speakers, ergonomic chair.
- **Bedroom Sanctuary** (`X: -5.8..-2.2, Z: +0.55..+3.8`): Raised `+0.20 m` oak platform step with glowing riser cove, fluted walnut slatted divider, low upholstered bed with layered cushions & terracotta throw, twin floating nightstands with warm orb lamps, framed dusk art.
- **Listening & Bookshelf Wall** (`X: +2.7..+5.5, Z: -2.4..+0.25`): Built-in warm walnut bookcase with LED strips, low credenza with hero animated vinyl turntable & glowing tube amp, Hi-Fi speakers on slender brass stands.
- **Open Kitchen** (`X: +2.3..+5.8, Z: +0.6..+3.8`): Peninsula counter with terrazzo top & two wood-brass bar stools, sage-teal lower cabinets, brass gooseneck faucet, recessed induction hob, kettle & skillet, floating oak shelves, retro-futuristic muted-teal refrigerator.

## 4. Camera Acceptance Views
1. `01_entrance`: Spawn view framing full living room, kitchen/bedroom peeks, panoramic bay, and cathedral.
2. `02_living_window`: Closer mid-room shot toward floor-to-ceiling rainy glass and layered skyline.
3. `03_sofa_seated`: Interactive sofa sit position (`Y ≈ 1.12 m`) overlooking tea set, candle, glass rain streaks, skyline, and cathedral.
4. `04_desk_closeup`: Close-up of designer walnut desk, ultrawide monitor, lamp, keyboard, and props.
5. `05_turntable_nook`: Close-up of listening credenza, spinning vinyl player, tube amp, and bookshelves.
6. `06_window_cathedral`: Near glass looking across sky-bridges, traffic trails, misty towers, and Gothic Cathedral.
7. `07_bedroom`: Raised sleeping sanctuary, fluted screen, pillows, throw, warm bedside lamps.
8. `08_kitchen`: Open kitchen peninsula, stools, teal cabinetry, kettle, shelves, fridge.
9. `09_lights_off`: Mood lighting shot with main ceiling coves switched off (lamps, candle, and city glow only).

## 5. Key Asset Plan
- **Custom Architectural & Hero Meshes (Blender → GLB, or sculpted procedural fallback until Blender MCP connects)**: Penthouse shell, chamfered mullions, fluted divider, kitchen cabinetry/peninsula/fridge, L-sectional sofa with beveled cushions & draped throw, coffee table, curved desk + monitor + keyboard, turntable + tube amp + speakers, platform bed + duvet/pillows, stylized multi-tier skyline towers, sky-bridges, Gothic Cathedral silhouette.
- **Curated CC0 Assets (Poly Haven)**: HDRI (`rooftop_night`), PBR maps (oak floor, walnut veneer, oat plaster, woven fabrics, terrazzo), props (`mid_century_lounge_chair`, `coffee_table_round_01`, `potted_plant_01/02/04`, `fern_02`, `ceramic_vase_01..03`, `brass_vase_02`, `decorative_book_set_01`, `book_encyclopedia_set_01`, `tea_set_01`, `alarm_clock_01`, `desk_lamp_arm_01`, `modern_ceiling_lamp_01`, `hanging_picture_frame_02`, `brass_candleholders`, `vintage_electric_kettle`, `throw_pillows_01`, `Camera_01`).
