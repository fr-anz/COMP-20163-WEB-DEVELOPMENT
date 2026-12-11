# Habi 3D Bag Modeling Handoff (Blender → WebGL)

| | |
|---|---|
| Assignee | Astra |
| Status | Delivered; merged into `dev` in PR #48 (2026-12-05) |
| Target runtime | Three.js `0.160.1` (`viewer3d.js`, Khronos PBR Neutral tone mapping + PMREM studio lighting) |
| Deliverable path | `public/assets/models/{slug}.glb` |
| Related docs | [PRD.md](PRD.md) (R4, R5, R6, N1) · [DSD.md](DSD.md#assets-and-provenance) · tests: `tests/Conventions/BagModelsTest.php` |
| New bags | Generated automatically from the product's 3D settings (§10) |

---

## 1. Goal & Context

The original procedural models in `resources/js/viewer/bagFactory.js` reflect older v1 SVG drawings rather than the v3 product photos in `public/assets/img/products/`.

This handoff covers modeling the **4 showcase catalog bags in Blender** and exporting them as web-optimized **`.glb` (glTF 2.0 binary)** assets so the 3D view matches the product photos accurately (weave texture, silhouettes, handles, straps, clasps, and hardware) while still supporting Habi's **Orbit** and **Peek inside** inspection modes.

`bagFactory.js` stays in the codebase as a fallback for admin-created products that do not have a `.glb` file.

---

## 2. Bag-by-Bag Modeling Brief

Use the corresponding `.webp` in `public/assets/img/products/` as a Blender **Reference Image** (`Shift+A → Image → Reference`) to match exact proportions, handle drop, pattern scale, and hardware placement.

### 1. Lakapati Buslo — `lakapati-buslo.glb`
- **Reference photo:** `public/assets/img/products/lakapati-buslo.webp`
- **Catalog dimensions:** `38 cm (W) × 34 cm (H) × 14 cm (D)` (`0.38 × 0.34 × 0.14 m`)
- **Exterior details to preserve:**
  - Gently tapered trapezoid tote body (slightly wider at the top rim than the base) with soft rounded bottom corners.
  - Natural beige **herringbone buri weave** with a wide **charcoal/dark grey geometric woven border motif** across the lower-to-mid body.
  - **Two cognac-brown leather top handles** with edge stitching, anchored on the front and back via **two silver round rivets per strap end**.
  - **Center cognac-brown leather closure tab** folding over the top rim to the front with a rectangular **brushed silver turn-lock clasp**.
- **Interior ("Peek inside"):**
  - Cream cotton lining (`#F3E7D3`) following the inner shell.
  - Interior zip pocket on the back wall + slip pocket on the front wall.

### 2. Habagat Tampipi — `habagat-tampipi.glb`
- **Reference photo:** `public/assets/img/products/habagat-tampipi.webp`
- **Catalog dimensions:** `28 cm (W) × 22 cm (H) × 11 cm (D)` (`0.28 × 0.22 × 0.11 m`)
- **Exterior details to preserve:**
  - Structured trapezoid satchel body with a **front-overhanging hinged top flap** with stitched/bound edges.
  - **Terracotta/rust-orange diagonal weave** on the sides/body, broken by **vertical natural straw + black braided stripes** framing a cream woven center panel.
  - **Glossy amber tortoiseshell resin top handle** mounted to the top via two **gold metal post rings**.
  - **Cognac leather center tab** coming down the flap into a rounded **polished gold push-lock / tongue clasp**.
  - **Four small brass/gold protective feet** on the bottom base.
- **Interior ("Peek inside"):**
  - Hinged flap must open cleanly backward via `FlapPivot` (see §4).
  - Cream cotton lining (`#F3E7D3`) with an interior zip pocket and slim pen/slip pocket.

### 3. Tala Kalupi — `tala-kalupi.glb`
- **Reference photo:** `public/assets/img/products/tala-kalupi.webp`
- **Catalog dimensions:** `30 cm (W) × 22 cm (H) × 8 cm (D)` — *note: match the photo's tall structured oval/bucket proportion (roughly `22–24 cm W × 24–26 cm H × 14–16 cm D`) rather than squashing it to 8 cm flat.*
- **Exterior details to preserve:**
  - Upright woven bucket body with **navy blue & cream diagonal/chevron stripes** (tight herringbone rows at the top and bottom, bold wide diagonal stripes across the middle).
  - **Braided natural straw collar/rim** wrapping the top opening.
  - **Gathered cream canvas drawstring pouch** rising out of the top rim, with natural cotton drawstrings exiting both sides and ending in **knotted tassels**.
  - **Cognac leather crossbody strap** with fine edge stitching, attached to small leather side tabs and **gold D-rings/clasps** on the left and right sides. (Model the strap draped cleanly in a natural arc/loop that doesn't wildly expand the bounding sphere or clip the floor `Z = 0`.)
- **Interior ("Peek inside"):**
  - Leave the top drawstring pouch **partially open** (enough to look down into the bag cavity without clipping) with cream cotton lining and one interior slip pocket visible inside.

### 4. Mayari Pitaka / Tote — `mayari-pitaka.glb`
- **Reference photo:** `public/assets/img/products/mayari-pitaka.webp`
- **Important note on photo vs. legacy catalog metadata:** The database slug is `mayari-pitaka` (`27 × 16 × 3 cm`), **but the v3 photo is a structured woven tote/handbag**, not a flat envelope clutch. **Model faithfully to `mayari-pitaka.webp`** (compact structured tote proportions, e.g., ~`30 cm W × 24 cm H × 12 cm D`); we will align the catalog copy/dimensions on the dev side if needed.
- **Exterior details to preserve:**
  - Tapered structured tote with wide flat over-under plaiting in **vibrant orange, deep teal, and golden yellow plaid/checker blocks**.
  - **Two black rolled leather handles** with teardrop stitched anchor patches on the front and back.
  - **Black leather corner guards** stitched onto the bottom left and right corners.
  - **Removable black leather tassel charm** hanging from a **silver keyring + short chain** looped around the right front handle base.
- **Interior ("Peek inside"):**
  - Open top with cream/warm beige cotton lining (`#F7EFD8`) and an interior slip pocket.

---

## 3. Coordinate System, Scale & Orientation

`viewer3d.js` auto-frames each bag using its bounding box/sphere, places a ground shadow plane at `y = 0`, and positions the initial camera at **35° azimuth, 66° elevation looking toward `-Z`**.

| Requirement | Blender Setting | Result in Three.js (glTF `+Y Up`) |
|---|---|---|
| **Units** | Metric, `Unit Scale = 1.0` (1 unit = 1 meter) | Real-world scale (e.g., 38 cm = `0.38`) |
| **Front of bag** | Faces **`-Y`** in Blender | Faces **`+Z`** (toward initial camera) |
| **Horizontal center** | Centered at `X = 0`, `Y = 0` | Centered on turntable axis |
| **Ground contact** | Lowest point (base / brass feet) sits on **`Z = 0`** | Rests cleanly on the contact shadow disc |
| **Transforms** | `Ctrl+A → Apply All Transforms` on all meshes | Scale `(1, 1, 1)`, no negative scales |

> **Tip:** Never leave negative scale (from mirroring) on any mesh — it flips face normals inside-out in WebGL.

---

## 4. Hierarchy & Node Naming (Required for "Peek Inside")

Habi's 3D viewer supports **Peek inside** (`viewer3d.js` → `setInside(true)`), which moves the camera over the opening and rotates any flap/handles out of the way.

Name your top-level objects/empties in Blender **exactly as follows** so the viewer can bind them automatically:

```text
BagRoot (Empty at 0, 0, 0)
├── Body                 # Exterior woven shell, bottom panel, fixed hardware/feet/corner guards/tassel
├── Interior             # Empty or Mesh group containing inner lining + interior pockets + zippers
├── FlapPivot            # (Habagat Tampipi only) Empty placed right on the back-top hinge line
│   └── Flap             # Hinged top flap + leather closure tab + upper clasp part
├── HandlePivot_Front    # (Optional, totes) Empty at the front rim attachment line
│   └── Handle_Front     # Front handle mesh
├── HandlePivot_Back     # (Optional, totes) Empty at the back rim attachment line
│   └── Handle_Back      # Back handle mesh
└── InteriorTarget       # (Optional) Empty placed inside the bag cavity (~40% height) for camera focus
```

### Pivot rules
- **`FlapPivot` (Habagat Tampipi):** Place the Empty's origin exactly along the **rear top crease** where the flap bends. Keep its local **X-axis running left-to-right** along the hinge so rotating around local **X** folds the flap cleanly backward (`-120°` to `-160°`) without intersecting the tortoiseshell handle or bag body.
- **`HandlePivot_Front` / `HandlePivot_Back` (Lakapati Buslo, Mayari Pitaka):** Place each Empty along the **rim/rivet attachment line** (local X-axis left-to-right). In code, front handles fold gently forward (`+X`) and back handles fold gently backward (`-X`) during Peek Inside. If a handle is rigid or shouldn't move (like `habagat-tampipi`'s tortoiseshell handle or `tala-kalupi`'s crossbody strap), keep it under `Body` instead.
- Keep `Interior` meshes cleanly inset inside `Body` with **no z-fighting** (leave at least `2–4 mm` wall thickness between exterior weave and interior lining).

---

## 5. Geometry & Topology Budget

Keep models crisp up close while fast to download and render on mobile phones (PRD N1 target: viewer ready < 2 s):

- **Triangle budget:** **10,000 – 30,000 tris per bag** (target ~15k–20k tris).
- **Real wall thickness:** Solidify the bag walls (never single-sided planes) so the rim and interior cavity look physical from every angle.
- **Don't model individual woven strands:** Capture the weave via **Normal + Roughness maps** on a clean low-to-mid-poly shell. Only model larger silhouette features physically (braided rim thickness, handles, rivets, clasps, corner guards, folded drawstring pouch, tassel).
- **Clean normals:** Check Blender's **Viewport Overlays → Face Orientation** before exporting — every visible outer and inner cavity face must be **blue** (no inverted red faces).
- **Bevels & shading:** Use **Shade Smooth** with weighted normals or clean support bevels on hard-surface hardware (clasps, rivets, rings, tortoiseshell handle) so specular highlights read smoothly.

---

## 6. Materials & Textures (Preserving the Photo Look)

Habi's viewer uses Khronos PBR Neutral tone mapping (exposure `0.85`) so base colors render close to their texture values, a near-white three-point studio rig, and a **PMREM studio environment map** for reflections. The bag stands on a procedural sandstone podium with a woven rust, cream and gold band, sized to its footprint. The canvas is transparent, so the panel's CSS backdrop (a warm studio wall with an arch that fades out for the interior view) shows behind it.

### Rules
1. **Principled BSDF only:** glTF 2.0 does not export Blender procedural nodes (`Noise`, `Brick`, `ColorRamp`, etc.). If you build procedural weaves or tortoiseshell patterns in Blender Shader Nodes, **bake them** to image textures (`Base Color`, `Normal`, `Roughness`) before exporting.
2. **De-lit Base Color (Albedo):** When sampling or projecting textures from the `.webp` photos, remove baked studio highlights and heavy drop shadows so Three.js's real-time lights shade the bag naturally as the user orbits 360°.
3. **Normal maps:** Bake/export as **OpenGL (+Y)** tangent-space normal maps (`Non-Color` color space in Blender).
4. **Texture sizes:**
   - Main woven body: **`1024 × 1024`** (or **`2048 × 2048`** max if needed to keep fine stripes/motifs razor-sharp).
   - Lining / leather / secondary parts: **`512 × 512`** or **`1024 × 1024`** (or shared atlas / solid Principled BSDF values for smooth metal & leather).
5. **UV layout:** Hide body UV seams along the **back center** or **bottom side edges** — never down the middle of the front face.

### Recommended PBR Material Targets

| Surface | Base Color | Roughness | Metalness | Notes |
|---|---|---|---|---|
| **Buri / Abaca weave** (`lakapati`, `mayari`) | Matte natural / dyed weave map | `0.75 – 0.88` | `0.0` | Normal map for crisp strand relief |
| **Tikog / Pandan weave** (`habagat`, `tala`) | Satin dyed weave map | `0.55 – 0.70` | `0.0` | Slight sheen along strands |
| **Smooth leather** (handles, tabs, strap, tassel, corners) | Cognac brown or deep black | `0.42 – 0.55` | `0.0` | Subtle fine-grain normal optional |
| **Tortoiseshell resin** (`habagat` handle) | Warm amber + dark espresso mottled texture | `0.12 – 0.22` | `0.0` | Low roughness catches studio highlights |
| **Gold / Brass / Silver hardware** | Warm brass `#D4AF5A` or silver `#D8D8D8` | `0.22 – 0.32` | `0.95 – 1.0` | Keep metallic ≥ 0.9 for crisp reflections |
| **Cotton lining & drawstring pouch** | Warm cream `#F3E7D3` / `#F5EFE4` | `0.88 – 0.96` | `0.0` | Soft fabric normal optional |

---

## 7. Blender Export Settings (`.glb`)

In Blender (`File → Export → glTF 2.0 (.glb/.gltf)`):

- **Format:** `glTF Binary (.glb)`
- **Include:**
  - `Limit to: Selected Objects` (or only the bag collection — exclude cameras, lights, and reference images!)
  - `Custom Properties`: Off (not needed)
- **Transform:**
  - `+Y Up`: **ON**
- **Data → Mesh:**
  - `Apply Modifiers`: **ON**
  - `UVs`: **ON**
  - `Normals`: **ON**
  - `Tangents`: Off (Three.js computes if needed, smaller file)
- **Data → Material:**
  - `Materials`: `Export`
  - `Images`: **`WebP`** (preferred for tiny file size; fallback `JPEG` for opaque maps / `PNG` for normal maps if WebP banding appears on normals)
- **Data → Compression (Draco):**
  - **Leave OFF for initial delivery** unless a `.glb` exceeds **2 MB** — uncompressed `.glb` loads immediately with Three.js's standard `GLTFLoader` without shipping WASM decoder assets. (We can also run `gltf-transform` compression on the dev side during integration if needed.)

### File Size Target
- Aim for **`0.5 – 1.8 MB` per `.glb`** (hard ceiling ~`2.5 MB`).

---

## 8. Pre-Handoff Verification Checklist

Before dropping the `.glb` files into `public/assets/models/` (or sharing them back), test each file in **[https://gltf-viewer.donmccurdy.com/](https://gltf-viewer.donmccurdy.com/)** (which uses Three.js under the hood):

- [ ] **No lights, cameras, or reference image planes** included in the `.glb`.
- [ ] **Front of bag faces the camera** on load and sits cleanly on the ground (`y = 0`).
- [ ] **360° orbit looks complete** — back, sides, bottom, and inside cavity all have proper textures and no stretched UVs or red/missing backfaces.
- [ ] **Interior lining & pockets** are visible when looking into the bag (and `FlapPivot` opens cleanly on `habagat-tampipi`).
- [ ] **Node names match §4** (`Body`, `Interior`, `FlapPivot`, `HandlePivot_*`).
- [ ] **Colors and patterns match** the `.webp` product photo closely without looking washed out or overly plastic.
- [ ] **Polycount** is within ~10k–30k tris and **file size** is ≤ 2 MB per `.glb`.

---

## 9. Deliverables

1. **Final web models** placed in `public/assets/models/`:
   - `public/assets/models/lakapati-buslo.glb`
   - `public/assets/models/habagat-tampipi.glb`
   - `public/assets/models/tala-kalupi.glb`
   - `public/assets/models/mayari-pitaka.glb`
2. **Source `.blend` files + working textures** — keep these **outside `public/`** (share via Drive/zip rather than committing heavy raw `.blend` files to git).

### Shipped models and editable masters

The four catalog models use a 2048 × 768 exterior color atlas per bag. Tiled normal and roughness maps follow the same reed crossings, so the light rolls across the plait as the bag turns. Each lining has its own jacquard, striped pocket fabric, bound openings and diamond-quilted base. The interior designs are interpretations based on the modeling brief.

| Bag | Interior construction | Triangles | GLB (decimal MB) |
|---|---|---:|---:|
| Lakapati Buslo | Diamond jacquard, nickel zipper, striped slip pocket and riveted leather D-ring keeper | 27,950 | 1.60 |
| Habagat Tampipi | Seed-patterned lining and flap reverse, oxblood accordion divider, brass zipper and twin pen sleeves | 28,790 | 1.35 |
| Tala Kalupi | Star-patterned lining, indigo back pocket and crescent front slip below the opening drawstring collar | 29,706 | 1.57 |
| Mayari Pitaka | Teal windowpane lining, wide rear slip and two graduated card slots with thumb cutouts | 29,230 | 1.34 |

On the product page, open **3D → Peek inside**. In the packed Blender masters, frame **1** shows the exterior and frame **30** opens the bag. The current masters, texture bakes and generator sources live in `~/Documents/Habi-3D/atelier/`. The `review/` folder contains studio renders of the re-imported GLBs.

### Separate reference clutch

`public/assets/models/woven-toggle-clutch.glb` is a standalone model of the supplied rose, plum and natural-straw clutch. Its woven surfaces use grain sampled from the reference photograph. The fixed wooden toggle has two cord holes. The braided fastening loop travels with the flap. The cream cotton lining, mulberry slip pocket and slim profile are interpretations of the hidden construction.

The viewer reads the optional `openAngle` on `FlapPivot` in radians. This clutch uses −174° so its deep flap clears the opening. The `Loosen` morph expands the mouth at the same time. Its packed master and re-imported renders live in `~/Documents/Habi-3D/reference-clutch/`.

---

## 10. Generated Models for New Bags

Bags added after the catalog get a model built from the product's `three_config`: the shape, size, colors, handle style, material, lining, pockets and pattern set in the admin product form. `tools/bag-models/generate.py` runs in headless Blender 4.5 LTS and writes a GLB that follows §3–§7: the node names from §4, a generated woven texture with normal and roughness maps, a lining with pockets, and darker shading toward the interior floor. Blender and its bundled NumPy run entirely on CPU. The four catalog review builds take about two seconds each locally and produce 0.49–0.79 MB GLBs.

The generator reads the primary local JPEG, PNG, or WebP and removes the source image before export. Alpha or an edge-connected studio backdrop mask isolates the body. Inset samples follow each row’s silhouette. A mirrored exterior atlas carries the front weave around the gussets, with gentle lighting correction, photo-derived normal and roughness maps, and a base taper adjustment of at most 10%. Upper handle or rim samples supply default trim colors. Explicit colors saved by the admin take precedence. Missing, unreadable, tiny, and low-confidence photos use the procedural material and original profile.

| Shape | Closure and handles | Viewer pivots |
|---|---|---|
| Tote | Double handles with tabs and rivets, or none | `HandlePivot_Front`, `HandlePivot_Back` |
| Satchel | Hinged flap, leather tongue and push lock; fixed top handle behind the hinge; brass feet | `FlapPivot` (opens −120°) |
| Sling | Top handle across the opening, or a crossbody strap lying behind the bag | `HandlePivot_Back` (top handle only) |
| Clutch | Envelope flap with a brass snap | `FlapPivot` (opens −172°) |

### How it runs

- **Automatically:** when Blender can run on the server, saving a product with a 3D view in **Admin → Products** builds the model after the response is sent. The admin never waits, and a failed build is only logged. Turning the 3D view off removes the model.
- **By hand:** `php artisan bags:model <slug>…`, `--missing` for every 3D product without a model, `--all` to rebuild every generated one, and `--out=file.glb` to write a copy elsewhere for review. For one slug, `--photo=/path/to/reference.webp` overrides the primary image.

Generated files live in the data directory (`data/models/{slug}.glb`, served at `/models/{slug}.glb`), never in `public/`. A hand-made GLB in `public/assets/models/` always wins, so the generator never replaces the four catalog bags or the reference clutch. A bag with neither file keeps the procedural model from `bagFactory.js`.

### Setup

Set `HABI_BLENDER` in `.env` to the Blender executable when it is not on `PATH`, and `HABI_BAG_MODELS_AUTO=false` to build only with the command.

The production image includes Blender 4.5 LTS at `/opt/blender/blender`, and CI builds a model with it before every deploy. All builds, including review exports, acquire the same filesystem lock in `data/models/.build.lock` before starting Blender. The four catalog photo builds peaked below 350 MiB each in local two-thread runs. Large uploads also need memory to decode the original before Blender scales it down. On an e2-micro (1 GB), add `HABI_BAG_MODELS_AUTO=false` to `/srv/habi/habi.env` and build models locally instead: run `php artisan bags:model <slug> --out=<slug>.glb`, then copy the file to `/srv/habi/data/models/` on the VM. `tests/Conventions/GeneratedBagModelsTest.php` builds every shape in real Blender and checks each GLB against this document. It is skipped where Blender is not installed, such as CI.

A generated model is a good stand-in, not a replica of the photo. For a bag that needs its exact silhouette, hardware or interior, model it by hand as in §2 and place it in `public/assets/models/`. Then add it to `BagModelsTest`.
