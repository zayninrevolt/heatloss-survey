# External-wall preset audit and correction

## Scope and decision

All 16 previously selectable external-wall presets were reviewed. Only the two named Open University brick-inner-leaf worked examples remain unchanged. The other 14 old labels remain readable in saved surveys, but are retired from new choices and cannot supply a design U-value until reviewed. This is not a statement that every old number was necessarily wrong: their labels did not establish the material, thickness, date or source assumptions needed to apply them.

The replacement catalogue has 14 choices: 13 rated, explicitly described examples/defaults and one known-U-value route. The implementation is `src/wall-presets.js`; diagram layers, displayed values, assumptions and source text share that catalogue.

## Source basis

BRE RdSAP 10 section 5.4 uses country-specific wall tables, while sections 5.6–5.8 require the relevant stone/brick thickness and added-insulation resistance. A wall construction category does not establish one universal U-value. The table's date ranges, country and insulation conditions must be respected.[2]

The two Open University brick/brick cavity entries remain published worked examples, not general cavity-wall defaults.[3]

Two additional, reproducible examples come from the supplied **Worcester Bosch L3 Low temperature heating and hot water system design**, reference **WBTA-000061-001-042024d**, and its handbook **WBTA-000060-001-042024c**, pages 8–9. The filled teaching slides supply the conductivity values and rounded outputs; the blank handbook alone does not supply all answers. These documents describe **lightweight concrete block**, which is not an interchangeable specification for an unspecified aerated block.

## Replacement rated choices

All U-values below are in W/m²K. Derived values retain full precision in the calculation and are displayed to two decimal places.

- **500mm sandstone/limestone, uninsulated, before 1976:** `54.876 × 500^-0.561 = 1.6798104358565689`. BRE section 5.6 / Table 12, age bands A–E. Not granite, another thickness, dry-lined or insulated stonework.[2]
- **225mm solid brick, uninsulated, before 1976:** **1.70**. BRE Table 13's 200–280mm category, represented by 225mm; no dry lining or added insulation.[2]
- **That 225mm solid brick plus 50mm added insulation:** `1 / (1/1.7 + 1.5) = 0.4788732394366197`. BRE sections 5.7–5.8 and Table 14, lambda 0.040 W/mK, before 1976. The added resistance is the prescribed Table 14 value, not merely insulation thickness divided by conductivity.[2]
- **That 225mm solid brick plus 100mm added insulation:** `1 / (1/1.7 + 2.75) = 0.29955947136563876`, with the same source conditions.[2]
- **115mm brick / unfilled cavity / 115mm brick / 13mm plaster:** **1.49**, Open University Activity 7(a), Table 7.[3]
- **115mm brick / 50mm full mineral-wool cavity fill / 115mm brick / 13mm plaster:** **0.52**, Open University Activity 7(b), Table 8; insulation conductivity 0.035 W/mK.[3]
- **100mm brick / 50mm open cavity / 125mm lightweight concrete block / 13mm dense plaster:** **0.86**, the supplied Bosch worked example's published rounded output. Conductivities are brick 0.84, block 0.190 and plaster 0.570 W/mK; cavity resistance 0.18 and Rsi/Rso 0.120/0.060 m²K/W. Direct unrounded layer arithmetic gives 0.8622552621342439; the preset deliberately uses the published rounded 0.86.
- **The same Bosch build-up with 50mm bead fill:** **0.39**, its published rounded output; bead conductivity 0.032 W/mK. Direct unrounded arithmetic gives 0.39335244230954075. This is not a universal rating for bead-filled cavities.
- **Timber frame as built, England, 1983–2002:** **0.40**, BRE Table 6, G–I. This is a recognised age/category survey default, not a calculation from the illustrative brick/cavity/frame/plasterboard diagram. The table does not specify an insulation thickness or stud fraction.[2]
- **System build as built, England, before 1967:** **2.00**, BRE Table 6, A–D. Confirmed system-build category, not an invented concrete/steel/timber specification.[2]
- **System build with confirmed 100mm added internal OR external insulation, England, before 1976:** **0.35**, BRE Table 6, A–E. Not applicable to an unknown insulation thickness.[2]
- **Cob as built, England, before 1983:** **0.80**, BRE Table 6, A–F. Not a universal earth-wall rating or a retrofitted-wall value.[2]
- **Park home as built, 1996–2005:** **0.70**, BRE Tables 1 and 11, park-home band I. Park-home age ranges are not interchangeable with the app's ordinary dwelling age bands.[2]

Scoped defaults refuse an unknown or incompatible recorded construction age. Where an ordinary dwelling band straddles a source boundary, a valid recorded exact year can resolve it. This is an explicit, labelled reference selection, not a general rule inferring every wall's materials from the property's age.

For other ages, countries, systems, thicknesses or documented manufacturer constructions, use **Known wall U-value with source**. It requires a finite whole-wall U-value within the existing app's 0.05–5 validation range and a nonblank source/assumption record. A source entry is a surveyor record, not independent validation by the app.

## Disposition of the old choices

The old generic solid stone (1.70), solid brick (2.10), added 50/100mm insulation (0.55/0.32), cavity unfilled/insulated (1.60/0.55), modern insulated (0.28), timber frame (0.40), system build uninsulated/insulated (2.00/0.35), cob (0.80) and park home (0.70) labels are retired. Some numbers match particular published cases, but none of those old labels recorded enough scope to apply that case safely.

The old **100/125mm aerated-block** references (0.87/0.77) are also retained as review-required historical labels, not silently renamed to the Bosch lightweight-block examples. Their exact numeric/material specification could not be independently established from the supplied documents in this audit. The user's earlier longhand figures are not declared false. They can be recorded deliberately through the known-U route with the corresponding workbook/table/calculation evidence. The Bosch lightweight-block numbers must not be substituted merely because the diagrams look similar.

No old selection is automatically mapped to a newly specified construction. An old wall label remains visible as **Review required**, is preserved on reload/JSON round trips, and blocks active exposed-wall sizing until resolved. The previous number is not applied as if it had been validated.

## Saved-data and report safety

- Calculation-data version advances from 4 to **5**; schema remains 4.
- Pre-audit wall inputs receive a calculation review notice without modifying their recorded labels or geometry.
- Legacy `wall_preset` aliases are copied to the current key only when that current key is absent. Explicit blanks are respected and cannot be revived from stale aliases.
- Review-required walls stay unresolved after autosave advances the method stamp; the persistent per-room warning derives from the still-recorded unsupported label.
- A new survey no longer silently preselects a specific insulated wall.
- Known U-value and evidence fields are saved and copied together with property construction defaults. Existing values require the normal replacement confirmation.
- Completed-room print cells include the U-value source and assumptions. Started incomplete rooms also print their review warnings, so an unresolved old wall cannot disappear from the assumptions report.
- The default catalogue is not a complete standards-compliant wall U-value calculator, RdSAP engine, certification or verification of hidden construction.

## Verification contract

`test/wall-presets.test.js` checks catalogue scope, source metadata, formula outputs, incompatible/unknown ages, the park-home boundary and fail-closed retired labels. `test/persistence.test.js` checks the version-5 review, unchanged input labels, idempotence and alias preservation. `test/browser/wall-preset-audit.spec.js` drives the actual UI, independent U × area × temperature-difference change, known-U evidence requirement, property-default copying, report content and retired-survey reload. Existing wall-picker, brick-cavity, radiator, saved-survey and whole-app suites remain required.

Numerical fixtures unrelated to this audit now select a documented construction rather than relying on the old automatic cavity assumption. The realistic two-storey oracle states its selected U-values explicitly; its deliberately controlled 0.32 case uses the known-U route with a synthetic-fixture source. These fixtures are not evidence about real properties.

## Supplied training documents

Worcester Bosch WBTA-000061-001-042024d and WBTA-000060-001-042024c, open/filled cavity examples and handbook pages 8–9. Original documents are retained privately, not republished with the app.

Sources:
[2] https://bregroup.com/documents/d/bre-group/rdsap-10-specification-10-06-2025 | BRE RdSAP 10 specification, June 2025
[3] https://www.open.edu/openlearn/nature-environment/energy-buildings/content-section-3.2.6 | Open University: multilayer wall worked examples

