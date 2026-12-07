# 3D Sneaker Models

## Where to put raw models
Export or download your `.glb` files into `models/raw/<product-slug>.glb` (e.g. `models/raw/kix-runner-01.glb`).

## Requirements per model
- Real shoe proportions
- Separate meshes/materials for recolorable parts (`upper`, `sole`, `laces`, `accent`)
- PBR textures (baseColor, roughness, normal)

## Free / CC0 / CC-BY Sources
- **Poly Pizza:** https://poly.pizza/search/shoe
- **Sketchfab (Downloadable):** https://sketchfab.com/search?features=downloadable&q=sneaker&type=models
- **AI Image-to-3D:** Meshy, Tripo3D, or Rodin

Once `models/raw/<product-slug>.glb` files are in place, we will run the `glTF-Transform` script to shrink each under 5 MB, bake neutral shading, and upload them to Supabase Storage.

## Attribution (CC-BY 3.0)

- Trainer by jeremy [CC-BY] (https://creativecommons.org/licenses/by/3.0/) via Poly Pizza (https://poly.pizza/m/cs7k_ENAZjQ)
- Pair of shoes by Poly by Google [CC-BY] (https://creativecommons.org/licenses/by/3.0/) via Poly Pizza (https://poly.pizza/m/3MskwjG-x4L)
- MaterialsVariantsShoe © 2021, Shopify [CC-BY 4.0] (https://creativecommons.org/licenses/by/4.0/) via KhronosGroup/glTF-Sample-Assets (https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/MaterialsVariantsShoe)
