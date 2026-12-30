# Character Guide — Original StickStudio Cast

Characters are **identity** (face, hair, brows, facial hair, body type, age group) layered with a separate **outfit** and **profession**. Every character has the same plain white fill (`#FFFFFF`) in the classic stickman tradition; there are no skin-tone settings, ethnic features or culture-specific designs. All are original procedural work; no existing character, mascot, brand or reference is imitated. No head coverings, wraps or hoods exist; old files that mention them resolve to a normal hairstyle.

## Cast (12 characters)
| id | Name | Age | Main | Hair | Default outfit / profession | Memorable feature |
|---|---|---|---|---|---|---|
| `mira` | Mira (میرا) | adult woman | yes | short bob, dark brown | teacher cardigan + glasses | warm coral cardigan and bob |
| `dara` | Dara (دارا) | young adult man | yes | side part, black | everyday teal sweater | swept side part and teal sweater |
| `setareh` | Setareh (ستاره) | child girl | yes | pigtails, black | student tee + backpack | two bouncy pigtails and red pinafore |
| `parvin` | Parvin (پروین) | elderly woman | yes | elder side tufts, grey | shopkeeper apron | small grey tufts, glasses draw and plum coat |
| `niloofar` | Niloofar (نیلوفر) | adult woman | — | high ponytail, dark brown | chef jacket + cap | long ponytail and chef tunic |
| `kian` | Kian (کیان) | child boy | — | child tuft, brown | student tee + backpack | playful top curl and yellow shirt |
| `hossein` | Hossein (حسین) | elderly man | — | elder side tufts, grey | farmer cardigan + glasses | white tufts, mustache and glasses |
| `tara` | Tara (تارا) | young adult woman | — | high ponytail, ginger | athlete jersey + cap | swinging ponytail and sun hat |
| `omid` | Omid (امید) | adult man | — | quiff, black | office suit + red tie | raised quiff and navy suit |
| `rana` | Rana (رعنا) | adult woman | — | top bun, black | scientist cardigan + glasses | top bun and round glasses |
| `sahar` | Sahar (سحر) | adult woman | — | short bob, black | nurse scrubs | bob and teal scrubs |
| `reza` | Reza (رضا) | adult man | — | textured crop, black | office suit + beard | crop and neat beard |

**Main story characters:** Mira, Dara, Setareh and Parvin are the simple, versatile leads who can carry most stories. Old project ids/names (`Alex`, `Sam`, `zombie`, `young`, etc.) map deterministically to this cast.

## Outfits, professions and packs (data only: `src/video/rig/outfits.js`)
Characters are separate from outfits, accessories and professions, so any compatible outfit can be swapped onto any character without code changes.

- **Character fill:** one universal white (`#FFFFFF`). Variety comes from age, gender, silhouette, expression, outfit, profession, hair and simple accessories.
- **Professions:** everyday, doctor, nurse, teacher, student, chef, shopkeeper, officeWorker, farmer, builder, driver, policeOfficer, firefighter, scientist, artist, athlete.
- **Outfits:** one universal pack (`default`) with modern wardrobe colours and simple patterns; outfits swap independently of character identity. No Iranian/culture-specific pack.
- **Swap in a scene:** `"cast":"mira","profession":"doctor"` or `"outfit":"default:chef"`. Inline outfit objects are also accepted (legacy pack prefixes resolve to universal outfits).
- **Define through data:** `cast.register(id, {...})`, `outfits.registerOutfit({id,pack,profession,clothing,accessories})`, `outfits.registerPack({id,label,outfits:[...]})`.

## Proportions and layer order
- Fixed proportions as share of standing height: adult/elderly head 38%, neck gap 4%, torso 31%, legs 27%; child head 44%, neck gap 3%, torso 30%, legs 23%. Children are about two thirds of adult height by default; elderly carry a gentle stoop.
- Legs are thin black (3% of height); line weight is one setting in `src/video/rig/line-style.js` (outline ≈0.6% of height, inner details thinner).
- Layer order: contact shadow → back arm → back leg/shoe → torso garment + waist/belt + pattern → neck column → front leg/shoe → front arm → optional bag → back hair → head gradient → front hair/facial hair/headwear → face.
- Hands are rounded mittens with a thumb; separate fingers are opt-in via `handStyle:"fingers"`.

## Signature trait
Every character (including custom ones) has **outlined eye rings** — a thin dark ring around each large white eye — and **paired catchlights** in every pupil. There are no rim strokes, halos or crown highlights.

## Hair library and testing
Hair uses smooth cute cartoon shapes: at most one back piece and one front piece, natural hairline, one shade + one highlight, bounce in motion; natural colours only (black, dark brown, brown, ginger, blonde, grey). Styles: sidepart, crop, quiff, childtuft, ponytail, topbun, pigtails, bob, elder (bald with side tufts). No fine strands, no continuous shape around the face/under the chin. Global off switch: `styleSettings.setHairEnabled(false)` or `STICKSTUDIO_HAIR=off`. Automated tests draw every style at multiple head angles/tilts and check that eyes/brows remain uncovered and no drawing error occurs; failing or complex styles are removed or simplified.

## Expressions
neutral, happy, laughing, sad, crying, angry, worried, scared, surprised, thinking, suspicious, proud, tired, shy, plus calm, curious, focused, excited, confident, confused, grateful, determined, hopeful, relieved, awed, embarrassed, grief, bored, disgusted, sleepy. Eyes and brows lead; blinking, breathing and gaze keep characters alive.

The cast lineup image is `docs/previews/cast-lineup.png` (regenerate with `node scripts/make-cast-lineup.js`); it is rendered through the normal character drawing path.
