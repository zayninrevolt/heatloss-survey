# External-wall presets: known-construction restoration

## Decision and scope

The first audit wrongly retired two previously agreed aerated-block workbook constructions. They are restored as ordinary selectable options with their original labels and unchanged U-values, not a forced manual-U workaround:

- **Brick, open cavity, 100mm aerated block + 13mm plaster: 0.87 W/m²K.**
- **Brick, open cavity, 125mm aerated block + 13mm plaster: 0.77 W/m²K.**

Their provenance is explicitly recorded as the user's confirmed heating-design workbook references. This correction does not claim to have independently re-derived them from the supplied Bosch lightweight-concrete-block example. The two block materials and their ratings remain distinct.

The catalogue now has **17 choices: 16 rated constructions/reference defaults and one known-U route**. It retains the supported stone, solid-brick, solid-wall insulation, brick/brick cavity, Bosch lightweight-block and cob entries without changing their U-values. Three explicit brick thicknesses and two manufacturer timber-frame examples extend the list without importing a large trade catalogue.

Coverage includes solid masonry and brick-inner-leaf cavities applicable to period/interwar English houses, later brick/block cavities, retrofitted solid walls and specified brick-clad timber frames. It is not an exhaustive material catalogue. Neither a property's age nor an illustration proves its hidden wall construction.

## Source basis

RdSAP section 5.7 / Table 13 supplies thickness-specific solid-brick defaults for age bands A–E. Sections 5.6 and 5.8 supply the retained stone equation and added-insulation resistance rules. Keep those defaults' age, thickness and lining restrictions visible and enforce them during resolution.[2]

The current MCS external-wall reference also points to location-dependent RdSAP Tables 6–10. That does not make this application a complete RdSAP or MCS implementation, and it does not turn a category-and-age default into a verified physical build-up.[4]

The two Open University worked examples retain their own brick dimensions, finishes and insulation specification.[3] The supplied Worcester Bosch documents remain the source of the separate lightweight-concrete-block examples, not substitutes for the user's aerated-block presets.

ROCKWOOL's Timber Frame Slab datasheet provides two specific brick-clad frame examples, with published insulation/stud depths, membranes and service-zone assumptions. Its figures and tables were inspected; the app draws its own schematic rather than copying manufacturer illustrations.[1]

## Current rated choices

All U-values are W/m²K. Derived values retain full calculation precision and display to two decimal places.

### Solid masonry and retrofit insulation

- **500mm sandstone/limestone, before 1976:** `54.876 × 500^-0.561 = 1.6798104358565689`, section 5.6 / Table 12. Not granite, arbitrary stone thicknesses, dry-lined or insulated stonework.[2]
- **102mm single-leaf brick, before 1976:** **2.50**, Table 13's up-to-200mm default. It is not the same construction as a full-thickness solid brick wall.[2]
- **225mm solid brick, before 1976:** **1.70**, Table 13's 200–280mm category.[2]
- **330mm solid brick, before 1976:** **1.40**, Table 13's 280–420mm category.[2]
- **450mm solid brick, before 1976:** **1.10**, Table 13's over-420mm category.[2]
- **225mm solid brick plus 50mm added insulation, before 1976:** `1 / (1/1.7 + 1.5) = 0.4788732394366197`. The added resistance is Table 14's prescribed value for lambda 0.040, not simply slab thickness divided by conductivity.[2]
- **225mm solid brick plus 100mm added insulation, before 1976:** `1 / (1/1.7 + 2.75) = 0.29955947136563876`, under the same source conditions.[2]

These are deliberately selected defaults, not automatic guesses from the house's age. Their no-dry-lining/added-insulation conditions remain visible; the retrofit drawings show internal OR external insulation, not both simultaneously.

### Cavity masonry

- **115mm brick / unfilled cavity / 115mm brick / 13mm dense plaster:** **1.49**, Open University Activity 7(a), Table 7.[3]
- **115mm brick / 50mm full mineral-wool fill / 115mm brick / 13mm dense plaster:** **0.52**, Activity 7(b), Table 8; insulation lambda 0.035 W/mK.[3]
- **Brick / unfilled cavity / 100mm standard aerated block / 13mm plaster:** **0.87**, the user's previously agreed workbook reference, restored unchanged.
- **Brick / unfilled cavity / 125mm standard aerated block / 13mm plaster:** **0.77**, the user's previously agreed workbook reference, restored unchanged.
- **100mm brick / 50mm open cavity / 125mm lightweight concrete block / 13mm dense plaster:** **0.86**, the supplied Bosch example's published rounded output. Brick lambda 0.84, block 0.190, plaster 0.570 W/mK; cavity resistance 0.18, Rsi/Rso 0.120/0.060 m²K/W. Direct layer arithmetic is 0.8622552621342439; the selected reference uses 0.86.
- **That Bosch build-up with 50mm bead fill:** **0.39**, its published rounded output; bead lambda 0.032 W/mK. Direct layer arithmetic is 0.39335244230954075. Not a generic bead-filled-cavity rating.

A change of inner-leaf material, block conductivity, plasterboard instead of wet plaster, or insulation is a different construction. Do not silently substitute the Bosch block examples for the agreed aerated-block walls.

### Specified timber-frame examples

- **Brick-clad frame, 140mm Timber Frame Slab in 140mm studs, no service void:** **0.28**, Figure 1 / page 3, with standard vapour-control and breather membranes and a 50mm clear cavity.[1]
- **Brick-clad frame, 90mm Timber Frame Slab in the published 89mm studs, 25mm service void:** **0.36**, Figure 2 / page 4, with standard membranes.[1]

The manufacturer's tables use insulation lambda **0.034 W/mK**, **15% timber bridging** and stud lambda **0.12 W/mK**. Brick cladding, OSB and plasterboard are identified in the figures; their thicknesses are not stated in this datasheet and have not been invented in the app. These are the manufacturer's reference details, not ratings for every frame of the same age. Reflective membranes, other products, different service zones or altered layers require their own applicable documented whole-wall U-value.[1]

### Other retained known material

- **Cob, as built before 1983, England:** **0.80**, RdSAP Table 6, A–F. A recognised default for confirmed cob in that age range, not all earth walls or retrofitted cob.[2]

## Unidentified constructions and saved-data safety

The generic system-build, system-build-plus-insulation, park-home and as-built timber-frame choices are not automatic rated options because their panel/frame/insulation build-ups are unidentified. Their old raw labels remain readable and review-required in existing surveys. They are not automatically mapped to the new manufacturer timber-frame examples.

Other vague historical labels remain retired. A retained raw label is not permission to keep applying an unsubstantiated number. The two restored aerated-block labels are exceptions because they are established specified workbook references, not unidentified generic materials.

- Existing supported choices retain their labels and numeric ratings.
- A saved survey using either restored aerated-block label resolves to its original 0.87/0.77 without user-entered U or automatic construction substitution.
- Unsupported raw labels survive reload/JSON import in disabled review-required options; persistent room warnings block active wall sizing until resolved.
- Schema **4** and calculation-method **5** are unchanged: this restoration adds selectable references rather than re-rating or remapping a supported known construction. The existing review mechanism continues to handle unsupported selections.
- New surveys do not silently preselect an external wall.
- **Known wall U-value with source** remains available for other documented constructions. It requires a finite 0.05–5 U-value and a nonblank evidence/assumption record; the app does not independently validate an entered citation.
- Property defaults copy a known U-value and its evidence together. Existing choices retain the normal replacement confirmation.
- Printed assumptions include the source and applicability; unresolved started rooms retain their review warnings.

## Verification contract

`test/known-wall-restoration.test.js` pins the agreed labels/ratings, specified material layers, period brick defaults, manufacturer frame details and exclusion of unidentified categories. `test/browser/known-wall-restoration.spec.js` checks enabled saved selections, independent U × opaque area × temperature-difference changes, reload/JSON import, printed provenance and property defaults. Existing audit, wall-picker, brick-inner-leaf, radiator, persistence and full browser suites remain required.

The visual picker keeps the native SELECT as the only calculation/storage value. Its original SVG schematic distinguishes thin membranes and OSB from thick masonry layers. Manufacturer and trade illustrations/catalogue exports are not committed or republished.

## Supplied training documents

Worcester Bosch WBTA-000061-001-042024d and handbook WBTA-000060-001-042024c, open/filled cavity examples and handbook pages 8–9. Original supplied documents are retained privately, not republished with the app. The restored aerated-block presets additionally retain the user's previously confirmed workbook provenance.

Sources:
[1] https://www.rockwool.com/siteassets/rw-uk/downloads/datasheets/timber-frame-slab-datasheet.pdf | ROCKWOOL Timber Frame Slab, typical wall U-values
[2] https://bregroup.com/documents/d/bre-group/rdsap-10-specification-10-06-2025 | BRE RdSAP 10: England wall and thickness defaults
[3] https://www.open.edu/openlearn/nature-environment/energy-buildings/content-section-3.2.6 | Open University: brick-inner-leaf cavity worked examples
[4] https://heatloadcalculator.mcscertified.com/docs/reference-sources/u-values | MCS: U-value reference sources
