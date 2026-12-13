# Wondrous court art

The game draws from 88 WebP files in [the court asset directory](../public/images/court). The board and scenery are separate illustrations. The grid, labels, health bars, buttons, focus rings, damage numbers and effects come from the game at runtime. Team colors survive a change of perspective. The player always controls the blue bases.

## Source sheets and export

The illustrations were generated with OpenAI ImageGen for this game. Each section records the source sheet name, the shipping paths relative to the court directory and the final generation prompt. The larger PNG sources are optional for development. The app has no image generation dependency.

Keep the two six-character sheets in reading order from top left. Trim transparent margins on each piece separately and preserve full silhouettes. The original three-quarter pieces used in the draft have a longest edge of 260 px. The portraits use a 622 × 412 crop. The board has transparent outer corners. Its playable area must match the eight equally spaced rows and columns in `.fields` in [court.css](../resources/css/court.css). Check both perspectives at a phone size after changing it.

## Sunlit Glade

`glade.png` → `glade.webp`

<details>
<summary>Generation prompt</summary>

```text
Use case: stylized-concept. Original high-end hand-painted 2D fantasy game BACKGROUND painting, wide 16:9 landscape. Enchanted sunlit wooded valley of an ancient woodland kingdom. A tabletop tactics game will be drawn OVER this painting later. Do NOT draw any game board, chess board, UI or characters in this painting. Must be an enthralling, welcoming, beautifully art-directed location. The most important scenery should be ON THE SIDES: on the far LEFT, a huge gnarled tree trunk and arching canopy, a richly saturated royal blue hanging swallowtail pennant with a simple elegant gold sunburst sigil on a wooden bracket, foreground mossy ruins, tiny daisies, golden orange mushrooms, and a sunlit stream spilling in a little waterfall into a turquoise pool between mossy boulders. On far RIGHT, an old stone watchtower ruin with flowering vines and hanging small brass lantern, golden leaf sprays. Top, layers of blue-green pine forest rising to a charming distant castle with impossibly tall teal-roof spires and white stone ramparts above the sunlit mist and pale cyan sky. Bottom, layer of deep petrol dark teal leaves, moss, ferns and flecks of marigold flowers framing the edge. Center mostly open shady green meadow clearing, low contrast, will be covered by game. Early autumn, gorgeous light shafts from upper center left, luminous warm chartreuse yellow green leaves against cool dark teal-green dappled shadows, subtle floating pollen. Style is confident hand DRAWN painterly storybook cel illustration, beautifully designed organic shapes, saturated rich color, charming premium hand-inked adventure RPG from the golden age of Flash games remastered in HD, precise expressive edge control, stylized chunky silhouettes, layered depth, clean. No text, no logos, no type, no watermark, no border, no characters, no board, no UI. Avoid photorealism or 3D.
```

</details>

## Inlaid board

`table.png` → `board.webp`

<details>
<summary>Generation prompt</summary>

```text
Use case: stylized-concept. A single beautifully hand-ILLUSTRATED, perfectly square fantasy medieval CHESSBOARD game asset, isolated on transparent background. Exact straight-on flat overhead ORTHOGRAPHIC view, all edges parallel to image edges. Top-down view of ENTIRE BOARD. No perspective or foreshortening. It comprises an EXACT regular checker grid of 8 columns and 8 rows, sixty-four square tiles of alternating colors, light warm honey sand-colored matte sandstone against muted soft mossy sage-green stone, sunny soft thin bevels, delicate wear and subtle tiny chipped corners, flat and legible, NO markings or objects on the playing surface. Hairline deep warm-brown seams. Light tile top left. Not too busy. Playing area edges perfectly straight and horizontal and vertical. The grid occupies 88% of image area by width. A narrow sturdy finely crafted game frame of dark warm chestnut carved wood follows the square edges. Handpainted golden brass trim, subtle woodgrain, elegant medieval bevels catching warm sunlight top left. In all four corners a small sculpted diamond brass fitting holding a glinting faceted teal sapphire. Small gold inlaid diamond and symmetrical leaf flourishes halfway along each wooden side. A very few clusters of small lush green ivy leaves, moss tufts and tiny white daisies trailing from the wooden OUTER corners around the frame. No other background or drop shadow. High quality studio game art, beautifully lit cel-shaded inked painterly style, crisp expressive dark outlines, vibrant and magical polished high-end hand-drawn 2D adventure strategy game. A gorgeous tactile, welcoming, epic and playful fantasy chessboard illustration remastered from the golden age of Flash games. Expertly sculpted forms with a confident clean painterly touch. No characters, NO text, numbers, letters, labels, runes, pieces, perspective, chess figurines, scene or UI. Isolated. Leave a narrow transparent margin around outer frame. Square canvas.
```

</details>

## Wordmark

`logo.png` → `wordmark.webp`

<details>
<summary>Generation prompt</summary>

```text
Use case: logo-brand. A single custom illustrated game logotype reading exactly "Wondrous" spelled W o n d r o u s, ONE WORD ONE LINE only, isolated on transparent background. Very wide 3:1 canvas. A proud giant swooping calligraphic medieval capital W and the rest in very bold broad readable lowercase old-style storybook serif letters, subtly arched along the top. A warm glowing ivory at the top changing to radiant gold at the bottom, hand painted chunky beveled metallic highlights, deep amber extrusion, heavy very dark blue almost black ink outline and close keyline shadow for readability over any landscape. A little faceted diamond shaped bright teal gem centered on a single delicate flowing golden underline flourish beneath the word. A couple small four point gold star glints sparkle on the lettering. Premium polished 2D illustrated title of an original magical forest tactics RPG from the golden age of Flash games. Charming, swashbuckling, bold, tasteful, very readable even as a tiny corner logo. Use all available width, tight to the enclosing rectangle. No large design behind, no badge, no backdrop, no other words, no slogans, no subtext, no characters, no props, no crest, no frame. TRANSPARENT alpha background.
```

</details>

## Opening six

`champions.png` → `pieces/{knight,ranger,arcanist,warden,cleric}.webp`

The sixth sprite was the Rogue reference for the alternate palettes.

<details>
<summary>Generation prompt</summary>

```text
Use case: stylized-concept. Generate a PRODUCTION 2D GAME SPRITE ATLAS, wide 3:2 landscape, transparent background. Exactly SIX DISTINCT isolated full-body sprites arranged precisely in a THREE COLUMN, TWO ROW regular grid, evenly spaced, 3 across above 3 across; each in the middle of its own square cell with clear space around it. No overlap, no cropping. Original fantasy turn-based medieval tactics game. The same iconic compact chibi proportions for all 6, oversized expressive head or big helmet taking HALF of figure height, short legs, big boots. Every sprite stands in a confident ready idle pose seen slightly from above, front 3/4 facing slightly RIGHT towards viewer. Full body including feet, NO BASE. Each sprite will be used at 80px so give each a very bold distinctive readable silhouette. Hand-drawn premium remaster of a lovable old Flash strategy game: very clean thick dark indigo ink OUTLINES, rich cel shaded high contrast, a few crisp bright specular highlights, simplified graphic shapes, gold trim, polished enamel, charming character design, saturated jewel hues. Lit top left. Match scale of all characters. Do not draw a scene.
TOP ROW LEFT: Dawn Knight. Bright polished silver knight, enormous closed round winged greathelm with gold edging, black visor with two tiny glowing sky blue eyes, silver pauldrons, sweeping cobalt BLUE plume, brilliant royal blue cloak, holds upright short broad sword on the right, blue kite shield with golden four-point star on the left.
TOP ROW MIDDLE: Ashen Ranger. Copper haired female archer in rich emerald GREEN pointed hood, tan leather boots, small golden wooden curved bow, quiver of arrows on back, alert wide hazel eyes.
TOP ROW RIGHT: Violet Arcanist. A tiny elderly wizard with enormous vivid PURPLE pointed drooping hat, bushy white mustache and white beard, dark violet robe, gold stars, brown staff topped with a glowing violet crystal.
BOTTOM ROW LEFT: Iron Warden. Dark GUNMETAL royal guard in very heavy armor and a cylindrical closed black-steel helm with a T slit and gold trim, no plume. Enormous charcoal and gold oval tower shield with embossed golden lion which covers most of his chest, small hammer.
BOTTOM ROW MIDDLE: Sun Cleric. Brown-skinned female priestess in white and golden yellow hood and robe, wavy brown hair, gold sun tiara, holding up a staff with a bright golden glowing sun.
BOTTOM ROW RIGHT: Velvet Rogue. Masked thief in rich maroon RED sharply pointed hood and dark leather tunic, shadowy face with two glowing yellow eyes, pair of curved silver short daggers in low sneaky stance.
Absolutely no lettering, text, labels, watermarks, frames, backgrounds, white sticker edges, ground, shadows or grid lines. All six characters isolated on transparent alpha, leaving space around each for slicing.
```

</details>

## Additional six

`specialists.png` → `pieces/{pikeman,frostweaver,druid,revenant}.webp`

The Herald and Ember Witch are dressed in blue in the final set.

<details>
<summary>Generation prompt</summary>

```text
Use case: stylized-concept. Generate a PRODUCTION 2D GAME SPRITE ATLAS, wide 3:2 landscape, transparent background. Exactly SIX DISTINCT isolated full-body sprites arranged precisely in a THREE COLUMN, TWO ROW regular grid, evenly spaced, 3 across above 3 across; each in the middle of its own square cell with clear space around it. No overlap, no cropping. Original fantasy turn-based medieval tactics game. The same iconic compact chibi proportions for all 6, oversized expressive head or big helmet taking HALF of figure height, short legs, big boots. Every sprite stands in a confident ready idle pose seen slightly from above, front 3/4 facing slightly RIGHT towards viewer. Full body including feet, NO BASE. Each sprite will be used at 80px so give each a very bold distinctive readable silhouette. Hand-drawn premium remaster of a lovable old Flash strategy game: very clean thick dark indigo ink OUTLINES, rich cel shaded high contrast, a few crisp bright specular highlights, simplified graphic shapes, gold trim, polished enamel, charming character design, saturated jewel hues. Lit top left. Match scale of all characters. Do not draw a scene.
Image 1 is the reference atlas. Make the second page of that set. Preserve exact art direction, shapes, thick inked outlines, full body size, pose direction, cel shading and style from the reference. Change ALL six characters to the following six brand new heroes. Leave clear transparent gutters between rows and columns.
TOP ROW LEFT: Thorn Pikeman, elven lancer, bright blond hair under green leaf-shaped domed helmet with gilded leaf ornaments, olive green scale armor, mossy cape, holds tall spear with a silver point upright on the right, fit whole thing.
TOP ROW MIDDLE: Crown Herald, jovial portly human king, bushy auburn beard and mustache, enormous golden royal crown with red jewels, red velvet cloak with bright white fur trim, holds a golden trumpet and a little golden pennant.
TOP ROW RIGHT: Ember Witch. Sorceress with wild orange flaming hair, small black horns and black coal pointed witch hat with red trim, black and flame orange robes, holding a bright ball of orange fire.
BOTTOM ROW LEFT: Frost Weaver. Pale young female ice mage, short silver white hair and a crown of tall brilliant icy blue crystals, sky blue hood, snow blue plush white fur mantle, holds a staff topped with a big icy cyan six pointed snowflake.
BOTTOM ROW MIDDLE: Briar Druid. Earthy young forest spirit mage, tousled bright moss green hair with tiny yellow flowers, small brown branching deer antlers, pointed ears, shoulder cape made of leaves, brown tunic, holds a gnarled wooden staff with glowing lime gem and leaves.
BOTTOM ROW RIGHT: Hollow Revenant. Black knight in scary dark obsidian indigo spiky armor and horned closed skull-faced helmet, two glowing spectral turquoise eyes, tattered purple cloak and glowing ghostly teal broadsword.
Absolutely no lettering, text, labels, watermarks, frames, backgrounds, white sticker edges, ground, shadows or grid lines. All six characters isolated on transparent alpha, leaving space around each for slicing.
```

</details>

## Opponent opening six

`rivals.png` → `pieces/red-{knight,ranger,arcanist,warden,cleric,rogue}.webp`

The reference is the opening six sprite sheet.

<details>
<summary>Generation prompt</summary>

```text
Use case: color-grading. Image 1 is a production grid of 6 transparent fantasy strategy game piece sprites. Create the rival TEAM palette variation of EXACTLY the same six sprites, 3 columns x 2 rows, separated and isolated on transparent background in the same order. Do not mirror, keep the same pose, same direction and scale, same thick ink outline, same great shape readability. For visual team identification across all 6, incorporate deep scarlet red cloth and steel-gray shaded armor, instead of blue cloth on knight, burgundy cloak with deep green lining on female archer, red and purple hat and robe on wizard, red-painted shield with gold lion on iron warden, ruby red and ivory trim on Sun Cleric and crimson and black rogue with red eyes. Gold trim unchanged. Keep skin tones and hair colors as in reference, same hero designs. Keep exact original style. Aim for consistency when comparing to original. Reduce scale 12% per sprite, each sprite centered in its own square cell. Leave at least 35 pixels of transparent space around every full figure for slicing. No text, no grids, no cropping, no overlap, no props, no floor or ground, no shadows, no backgrounds, no white borders. TRANSPARENT background with alpha.
```

</details>

## Opponent additional six

`rivals2.png` → `pieces/red-{pikeman,herald,pyromancer,frostweaver,druid,revenant}.webp`

The reference is the additional six sprite sheet.

<details>
<summary>Generation prompt</summary>

```text
Use case: color-grading. Image 1 is a production grid of 6 transparent fantasy strategy game piece sprites. Create the rival TEAM palette variation of EXACTLY the same six sprites, 3 columns x 2 rows, separated and isolated on transparent background in the same order. Do not mirror, keep the same pose, same direction and scale, same thick ink outline, same great shape readability. For visual team identification across all 6, incorporate deep scarlet red cloth and dark steel-gray shaded armor. First row: change the green pikeman's cloak to bright scarlet, dark burgundy and black trims on king with red cape, flowing red cloak on fire sorceress. Second row: scarlet with cyan and white on the ice sorceress with bright blue ice crown, red autumn leaves and scarlet cape on forest mage with green gem, red cape and dark gunmetal armor with glowing scarlet sword on dark knight. Gold trim unchanged. Keep skin tones and hair colors as in reference, same hero designs. Aim for consistency when comparing to original. Reduce scale 12% per sprite, each sprite centered in its own square cell. Leave at least 35 pixels of transparent space around every full figure for slicing. No text, no grids, no cropping, no overlap, no props, no floor or ground, no shadows, no backgrounds, no white borders. TRANSPARENT background with alpha.
```

</details>

## Opening portraits

`portraits.png` → `heroes/{knight,ranger,arcanist,warden,cleric,red-rogue}.webp`

Based on the opening six.

<details>
<summary>Generation prompt</summary>

```text
Use case: stylized-concept. Image 1 is a cast of 6 original character sprites to portray in CLOSE-UP hero portraits. Change composition and use new art. Create one SQUARE contact sheet for a premium hand-drawn fantasy Flash-style RPG. A perfect grid of TWO columns and THREE rows edge-to-edge, no dividers or margins. SIX landscape 3:2 rectangular mini illustrations of equal size. One hero per cell, in this exact order, reading left to right:
ROW 1 LEFT blue-plumed winged greathelm Dawn Knight with just two luminous light-blue eyes in the closed black visor and silver sword raised; ROW 1 RIGHT red-haired hooded green Archer girl with bow and arrows;
ROW 2 LEFT white-bearded purple wizard conjuring violet sparkles; ROW 2 RIGHT dark Iron Warden with closed cylindrical steel bucket helmet with gold trim and black T visor and gold lion shield raised;
ROW 3 LEFT brown-skinned white hooded sun priestess with golden radiant sun staff; ROW 3 RIGHT crimson hooded shadow thief with only yellow eyes and two curved silver daggers.
Richly illustrated stylized BUST portraits of these exact CHIBI characters in heroic dynamic action poses. Frame from chest to top of head. Their iconic helmets and faces are centered, the eye line is in the middle of each rectangle, lower edge cuts off at chest, very readable. Camera low angle. Heroes face slightly LEFT. The background INSIDE each card is a painterly fantasy illustration with gleaming rim lighting and wind motion, little glints, sparkling magic, sun rays, colorful clouds, distant woodland and fantasy castles, character-specific bright deep color. Brilliant blue sky behind the silver knight, sunlit green forest behind ranger, purple stars behind wizard, warm copper and stone behind warden, radiant golden sky behind priestess, crimson behind thief. Glorious expressive clean cel shading with very bold dark ink outlines, gold highlights, dynamic, charming, iconic. Hero must fill each frame. No borders, frames or gaps, no text, no symbols outside illustrations, no words anywhere. Full bleed. Two across, three down. Make image square.
```

</details>

## Additional portraits

`portraits2.png` → `heroes/{pikeman,red-herald,red-pyromancer,frostweaver,druid,revenant}.webp`

Based on the additional six.

<details>
<summary>Generation prompt</summary>

```text
Use case: stylized-concept. Image 1 is a cast of 6 original character sprites to portray in CLOSE-UP hero portraits. Use new compositions and art. Create one SQUARE contact sheet for a premium hand-drawn fantasy Flash-style RPG. A perfect grid of TWO columns and THREE rows edge-to-edge, no dividers or margins. SIX landscape 3:2 rectangular mini illustrations of equal size. One hero per cell, in this exact order, reading left to right:
ROW 1 LEFT golden-haired elven warrior in leafy green helmet wielding tall silver-tipped spear, woodland behind; ROW 1 RIGHT dignified middle aged king with a crown, red bushy beard, trumpet and a flag, warm sun and towers behind;
ROW 2 LEFT smirking flame-haired fire witch in dark hat with fiery orange magic; ROW 2 RIGHT young silver-haired ice mage in a crown of sky blue ice crystals with snowflakes;
ROW 3 LEFT green-haired antlered Druid, gnarled branch staff and forest behind; ROW 3 RIGHT fearsome dark armored revenant with horned skull helm and glowing turquoise eyes, ghost sword and purple mist behind.
Richly illustrated stylized BUST portraits of these exact CHIBI characters in heroic dynamic action poses. Frame from chest to top of head. Their iconic helmets and faces are centered, the eye line is in the middle of each rectangle, lower edge cuts off at chest, very readable. Camera low angle. Heroes face slightly LEFT. The background INSIDE each card is a painterly fantasy illustration with gleaming rim lighting and wind motion, little glints, sparkling magic, sun rays, colorful clouds, distant woodland and fantasy castles, character-specific bright deep color. Glorious expressive clean cel shading with very bold dark ink outlines, gold highlights, dynamic, charming, iconic. Hero must fill each frame. No borders, frames or gaps, no text, no symbols outside illustrations, no words anywhere. Full bleed. Two across, three down. Make image square.
```

</details>

## Alternate blue uniforms

`allies.png` → `pieces/{rogue,herald,pyromancer}.webp`

These designs separate three red-clad champions from their opponents. The references were the three original cutouts.

<details>
<summary>Generation prompt</summary>

```text
Use case: color-grading. Create the BLUE TEAM color variant of these THREE specific original game sprites. Horizontal transparent wide 3:1 landscape sprite sheet with ONE ROW of THREE figures, left to right, in three equal-width cells, lots of clear space between, completely separate, each centered within its square third with margins. Preserve the individual character designs, proportions, poses and exact 3/4 direction from the respective reference images. Only modify their fabric and gem COLORS for team readability.
LEFT Image 1: Velvet Rogue, black shadow face and glowing yellow eyes, exactly same angular hood, cloak, boots, gold and leather details, very short stylized body. Change the hood, cloak and tunic fabric to deep blue-violet with bright COBALT BLUE highlights, KEEP a small crimson bandana over the mouth, KEEP his two original silver curved short daggers, one on each side.
CENTER Image 2: Crown Herald. This exact jolly little bearded king, big smile, holding up a golden trumpet with pennant. Replace all red velvet fabric on robe, cloak, banner and crown with rich sapphire BLUE and change gems to sky blue. Keep gold heraldry, brown beard, white fur trims and gold crown.
RIGHT Image 3: Ember Witch. This exact girl, bright orange hair and orange flame floating above palm, change only the red fabric on the witch hat, short cape and coat to cobalt blue trim on a deep indigo-black base, bright gold embroidery unchanged. Keep orange hair, red jewel on hat and flame as they are.
Crisp graphic cel-shading, thick dark ink outlines. Keep complete silhouettes on transparent alpha, all three full bodies and feet unclipped, no frame, no dividers, no text, no borders, no sticker cutout, no shadow, no backdrop, no base. All characters same height.
```

</details>

## Matching portraits

`alliedPortraits.png` → `heroes/{rogue,herald,pyromancer}.webp`

The references were the original portraits and the blue uniforms.

<details>
<summary>Generation prompt</summary>

```text
Use case: color-grading. For an original illustrated strategy game, create one VERTICAL 1:2 aspect ratio full-bleed contact sheet. Precisely THREE wide 3:2 character illustrations STACKED TOP TO BOTTOM in a SINGLE COLUMN. No margins, no gaps, equal heights. Use the same compositions, poses, classic animated Flash game style, expressive cel-shading, detailing, bold dark outlines and proportions as the three individual original illustrations in input images 1, 2, 3. They are original character portraits for the blue team. Image 4 shows the three costumes in the required BLUE color scheme. Keep all skin, face, hair, shapes and gold trim identical to first three. Only change fabric colors and some backdrop lighting to complement.
Top third: Reference 1, Velvet Rogue with glowing yellow eyes and twin silver daggers, change hood, cape and tunic to rich cobalt blue and deep blue-violet. Keep a crimson scarf across the mouth, and behind him a luminous pink moon in a midnight violet sky with silhouette of a distant fantasy castle.
Middle third: Reference 2, Crown Herald. Jolly brown-bearded rosy-cheeked dwarf King blowing his golden horn. Replace red velvet on the crown, royal cape and banner with sapphire BLUE and jewels with sky-blue jewels, maintaining gleaming intricate golden trim and spotted white fur. Keep sun and warm yellow sunlit castle landscape with gold and blue flags.
Bottom third: Reference 3, Ember Witch with vivid flame-orange windswept long hair and floating golden flame in hand, with volcanic castle view behind. Keep colors of face, red jewels, bright orange hair and fire. Change fabric on hat, cape and costume to deep black-indigo and COBALT BLUE, with identical gold details.
Edge-to-edge three wide equal rectangles, each one a chest-up action close-up. No text, no graphic overlays or watermarks, no borders.
```

</details>

## Orders and resources

`icons.png` → `icons/{move,attack,skill,end,hp,mana,blue,red,crown,range,scroll,compass}.webp`

<details>
<summary>Generation prompt</summary>

```text
Use case: stylized-concept. Game interface ICON SPRITE SHEET of exactly 12 isolated charming fantasy game icons for a premium hand-inked old Flash strategy game. TRANSPARENT background. Arrange FOUR even columns and THREE rows of floating separate icons. All icons have a cohesive clean bold graphic silhouette, bright richly saturated gem colors, golden highlights, chunky thick dark navy outlining, punchy polished hand painted cel-shaded cartoon style, little details, immediately readable at 32x32. Each icon is centered in its OWN square cell with empty transparent padding on all sides. Assets only, NO buttons or container plates, no grid lines, no shadows or backdrops.
First row LEFT TO RIGHT: one brown leather winged boot with gold buckle and little white feather wing (move), two crossed shiny silver swords with golden hilts (attack), vivid purple magical four-point star with sparkles (special), a fluttering emerald-green pennant on a gold flagpole (end turn).
Second row LEFT TO RIGHT: bright ruby red heart (health), luminous cyan blue water droplet crystal (mana), blue shield with golden rim and gold star (your team), red shield with gold rim and gold diamond (enemy team).
Third row LEFT TO RIGHT: a simple golden royal crown with red gem, a wooden bullseye circular archery target with an arrow, a rolled vellum scroll with a red wax seal, a shining brass navigator's compass with red needle pointing northeast.
Make 12 icons in a clear, high-quality cartoon mobile game art style. All objects fully visible in frames. No lettering or words. 4:3 canvas, clearly separated icons on true transparent alpha with generous blank spaces between.
```

</details>

## Turn banner

`ribbon.png` → `ribbon.webp`

<details>
<summary>Generation prompt</summary>

```text
Use case: stylized-concept. Create a single game UI ornament, a BLANK royal cobalt sapphire BLUE horizontal heraldic ribbon banner with folded forked swallowtail ends to each side. Isolated on transparent background with alpha. Very wide aspect: about five times wider than high. Center of this banner wide plain rich dark navy blue silk EMPTY area ready for a "your turn" title to be added by other software later. Do NOT include text. Straight-on and symmetrical with a very slight upward arch, thin double warm gold fabric stitched trim and a small simple decorative gold diamond stud near each outer end. Two or three subtle elegant deep folds in the side tails. No symbol or decoration across center, just plain blue, no other imagery. No shield, no gem, no words, no letters, no watermark, no characters. Strong very dark thick ink outline, clean bold painterly cel-shading, vibrant blue and gold. Expert hand-illustrated polished game interface element from a gorgeous classic medieval Flash game remastered in HD, chunky silhouette, charming adventure RPG. Full horizontal object tightly framed across full image width.
```

</details>

## Arena party

`party.png` → `party.webp`

<details>
<summary>Generation prompt</summary>

```text
Use case: stylized-concept. The source shows a cast of six original characters. Draw a brand new, SINGLE heroic ensemble illustration of THREE of them for the main menu of the same premium old-fashioned Flash-style strategy game. Square canvas. One full group, isolated against transparency. Eye-catching adventure key art. Three characters in one dynamic triangular poster composition. In the foreground at lower center is the hero Dawn Knight in brilliantly polished silver plate armor trimmed in gold, giant closed winged helmet with a cobalt blue plume, just two glowing light cyan eyes inside dark visor, a blue gold-star heater shield held in his left hand and silver sword raised to the top LEFT in his right. His blue cloak blows left. On the left BEHIND the knight, the green hooded ginger-haired archer woman from the source aims a drawn bow dramatically off to the left. On the right behind him, the elderly white-bearded mage with purple starry pointed hat leans to the right casting an incandescent violet spell from his wizard staff. The chibi proportions and faces must closely match the 3 corresponding characters in the supplied image. No extra characters. No ground, no rocks, no background, no frame, no text, no title. Whole bodies and feet visible, everything grouped and overlapping in one natural cover illustration. A little magical gold sparkling stardust dancing about the heroes. Keep every part of the art inside the edges with just a little clear padding. Big expressive poses, brilliant painterly highlights, flowing cloaks and glossy cel-shaded forms outlined with inky dark contours, luminous warm sunlit rim lighting. Iconic, charming, lively, the very best adventure game cover art of the early 2000s, appealingly cute, lavishly illustrated. True transparent background.
```

</details>

## End of battle

`endings.png` → `{victory,defeat}.webp`

<details>
<summary>Generation prompt</summary>

```text
Use case: stylized-concept. One WIDE 2:1 TRANSPARENT sprite sheet with TWO separate, complete, centered sticker-like game illustrations, side by side, of the same original Dawn Knight from the reference hero ensemble, for the victory / defeat screen. Left half island and right half island do NOT touch or share details. Full transparent background and clear generous transparent empty gap down the vertical middle at x=50%, 8 percent empty between stickers. All of each illustration, sparkles and plumes inside its respective half with breathing room, nothing cropped by canvas.
LEFT illustration centered at 25% x: a jubilant squat chibi Dawn Knight mid-leap, closed winged silver greathelm, two shiny upward happy curved cyan eyes in black visor, voluminous windswept cobalt blue plume. He triumphantly holds aloft a shining five-pointed golden star trophy with a small gold stem. Golden laurel wreath arcs on both sides under him. Tiny blue and gold confetti and twinkling light glints.
RIGHT illustration centered at 75% x: the exact same main knight kneels on one knee wearily, forlorn slumped shoulders and head hung low, drooping blue plume draped downward, sad cyan eyes in closed black visor, leaning on his worn but beautiful cobalt blue heater shield with a gold star. Small soft blue teardrop and tiny little orange autumn leaves beside him. Charming, bittersweet, no injuries.
Each is a separate roughly square compact graphic with matching visual weight, upper body big, very short legs. Bright polished silver and gold plate, winged helmet, blue plumed crest, rich gold trim, luxurious candy-like cel shading, thick dark ink silhouette, creamy rimlight, expertly illustrated for a premium adventure strategy Flash game. NO TEXT, no numbers, no lettering, no interface, no other character, no frame, no scene, transparent negative space between and around the separate drawings.
```

</details>

## Four directions for each champion

Each of the twelve source images uses the corresponding friendly and rival cutouts from `pieces/` as references, in that order. The top row belongs to the local player. The bottom row belongs to the opponent. The source columns are west, north, south and east. Each row is exported in compass order to `poses/<id>.webp` or `poses/red-<id>.webp`.

Each strip is 960 × 240 px. Export four 240 px squares in north, east, south and west order. Leave 4 px around the longest dimension, center each figure horizontally and align the feet 4 px above the bottom edge. The source archive includes a PHP GD script to normalize the alpha range, trim the gutters and export the strips. [The figurine component](../resources/js/court/Art.tsx) selects the square using `object-position`. A change in direction requires no new image request.

<details>
<summary>Shared prompt and individual descriptions</summary>

Insert the matching character description at the placeholder in the shared prompt.

```text
Use case: stylized-concept. Make ONE production sprite sheet with an ALPHA transparent background for an illustrated fantasy chess game. The two reference cutouts show the same original Wondrous hero in two team palettes. Draw a precise FOUR-DIRECTION TURNAROUND of that single character in EACH palette. Reference 1 is the TOP ROW. Reference 2 is the BOTTOM ROW.

LANDSCAPE 2:1 ratio, exactly 4 equal columns and 2 equal rows of square cells. EXACTLY EIGHT individual full-body game miniatures, centered individually with generous transparent margins and clear gutters. Each miniature should occupy about 82 percent of its own cell height. All poses have IDENTICAL chibi proportions and height with feet on the same baseline in each row. No parts touching.

BOTH rows follow THIS EXACT LEFT TO RIGHT ORDER:
COLUMN 1: WEST. True left side PROFILE, face and toes point LEFT toward the left edge of the image.
COLUMN 2: NORTH. Directly from BEHIND. Back of head, back of clothing and heels. Entire character faces AWAY from us. Absolutely no eyes, no face, no chest.
COLUMN 3: SOUTH. Direct symmetrical front. Face and chest look straight toward us.
COLUMN 4: EAST. True right side PROFILE, face and toes point RIGHT toward the right edge of the image.
The two outside figures in each row look OUTWARD, away from each other. Head and torso, both feet, gear all turn together. This is an orthographic model sheet with one identical, stable, standing ready pose rotated physically in space. Keep the equipment in the same anatomical hands as the character turns, allowing naturally hidden props behind the body.

[champion description]

Keep the original hand-inked Flash fantasy illustration aesthetic EXACTLY. Rich saturated cel colors, luminous metal highlights, thick dark ink outlines all around the silhouettes, beautiful bold simplified shading, readable tiny. Camera close to horizontal, slightly above eye level, every character remains standing upright. Transparent background. No text, no numbers, no arrows, no grid, no backdrop, no drop shadows, no floor or discs. No crop, no overlapping pieces. No additional characters.
```

### knight.png

```text
Dawn Knight. A silver round helmet with gold winged side crests, black horizontal eye slit with cyan eyes, huge swept-back horsehair plume, cloth cape, short silver boots, star-emblem heater shield on the character’s RIGHT arm (at viewer left in the front view), silver sword in their LEFT hand. In the LEFT-FACING view show sword side and the plume blowing RIGHT, in the RIGHT-FACING view show shield side and plume blowing LEFT. Back shows the large plume and cape. TOP: royal blue plume, cape and shield. BOTTOM: crimson red plume, cape and shield.
```

### warden.png

```text
Iron Warden. Dark graphite cylindrical great helm with GOLD T slit on its front, small gold rivets, black plate pauldrons trimmed gold, very squat stocky body, a small square hammer hanging from the character's RIGHT hand and a very recognizable large oval shield with a gold lion on their LEFT arm (on the viewer's RIGHT in the front view). Show the ornate shield side in the left-facing profile, the hammer side in the right-facing profile. The back of the helmet is closed solid metal with rivets, zero face holes. Make a short heavy cloth tabard in team color visible on the back of his armor, gold trim and a small gold lion emblem. TOP: navy blue cloth and dark blue shield. BOTTOM: crimson red cloth and shield.
```

### rogue.png

```text
Velvet Rogue. Face in deep shadow, narrow luminous eyes inside a long floppy hood with decorative gold brim and pointed tip swept backwards, leather boots, red lower face scarf, little brown belt, short tattered cape and TWO curved silver daggers, one in each hand held outward low. Back is primarily rich folded hood and cape with gold trim. TOP: deep cobalt blue hood, cape and tunic, GOLD eyes, red lower face scarf. BOTTOM: dark scarlet hood, cape and tunic, glowing RED eyes. The point of the hood trails behind each profile as the face looks out.
```

### ranger.png

```text
Ashen Ranger. Tiny orange-haired archer with big brown eyes, pointed hood with a golden wheat emblem on the side, short cloak and brown gloves, leather boots. Curved little gold and brown bow in their LEFT hand, quiver of white-feathered arrows on the BACK. In back view, show back of pointed hood, quiver crossing back of the cape, orange curls peeking below. TOP: forest green hood tunic and cape, gold piping, brown leather. BOTTOM: wine-red cape hood and tunic with gold trim and cream lining. Keep bobbed orange curls and compact bow curved away from her body.
```

### arcanist.png

```text
Violet Arcanist. Short elderly wizard, long white beard and curled mustache, thick white eyebrows, oversized gold-star-patterned floppy pointy hat with a big brim and gold buckle. Short wooden staff with a VIOLET diamond crystal at top in his LEFT hand. Free right hand held out. Back view shows back of his starry hat and cloak and a little white hair without any beard or face. TOP: rich purple robes, purple hat and cape with scattered big gold stars. BOTTOM: dark scarlet robes and hat with big gold stars and ivory lining. Both with violet crystals.
```

### cleric.png

```text
Sun Cleric. Little warm tan-skinned woman with dark brown wavy hair, round ivory hood with golden sun emblem centered on front, white bell sleeves with golden hems and white outer cloak. Her LEFT hand holds a gold staff with bright yellow sun ornament at head height. Back of hood ivory with gold trim and a sun symbol on the cape. TOP: white, gold and vivid sun-YELLOW. BOTTOM: white, gold and ruby RED trims and red inner tunic, bright red panel with yellow sun emblem on back.
```

### pikeman.png

```text
Thorn Pikeman. Small elf lancer, pointed ears, golden windswept hair, ornate low green-and-gold leaf and feather helmet, scale armor, brown boots, leaf tabard, tattered cape blowing behind. Compact vertical spear in LEFT hand, point at head height. TOP: green leaf helmet with green feather, green scale armor and cape. BOTTOM: black armor with red plume, cape, scarf and tabard. Both have gold trim, blond hair and green eyes. Back shows hair, helmet and cape.
```

### herald.png

```text
Crown Herald. Plump cheerful man with short brown hair and thick cinnamon beard, enormous gold crown, fur-trimmed velvet mantle, blowing a little golden trumpet with a fleur-de-lis banner held up at mouth level. Left profile trumpet points LEFT, cape trails right. Right profile trumpet points RIGHT, cape trails left. Front view looks head on, raised trumpet slants toward viewer right. In back view show back of crown, hair and ermine cloak bearing a gold fleur-de-lis, trumpet barely visible. TOP: sapphire gems, blue mantle and banner. BOTTOM: ruby gems, red mantle and banner.
```

### pyromancer.png

```text
Ember Witch. Small flame-haired sorceress, floppy dark pointed hat with black horns, gold hem, fire motif and red diamond on front of brim, orange curls, dark boots, robe with gold trim. A compact orange-yellow flame in the palm of her LEFT hand. Back shows orange curls under hat and a cloak in team colors. TOP: royal BLUE tunic and cape with gold flame, blue hat band. BOTTOM: red cloak, black and red tunic with gold flame, red hat band. No effects other than the small flame.
```

### frostweaver.png

```text
Frost Weaver. Petite ice mage, white bobbed hair with bangs, blue eyes, ice crystal tiara, rich fur-trimmed winter hood and short overcoat, white snowflake emblem. Her LEFT hand holds a short upright icy staff with a glowing six petal ice crystal snowflake at head height. Back shows hood with fur trim, a distinctive white snowflake on the back of the coat, the little hood and icy crown from behind. TOP: azure blue coat, hood and cape. BOTTOM: bright RED coat, hood and cape. Both crowns and staff tips icy blue.
```

### druid.png

```text
Briar Druid. Petite big-eyed forest elf, green hair with daisy hair clips and green eyes, pointed ears, two small branched deer antlers, layers of leaves on shoulders and cloak, gold leaf brooch. Short twisted brown wood staff holding a bright lime green diamond crystal in her LEFT hand. Back shows leafy cloak, green hair and antlers. TOP: fresh green cloak and green leaves on crown. BOTTOM: crimson mantle and RED cloak and red leaves, green hair. Keep the staff at head level. Visible gaps between each sprite.
```

### revenant.png

```text
Hollow Revenant. Tiny imposing spirit knight in heavy gunmetal plate with spiky pauldrons, curved horns and face hidden by angular metallic full helmet, glowing eye slits, skull belt buckle, torn short cape. Jagged spectral sword in their LEFT hand held vertically to one side. Back shows helmet without face holes or eyes, horns and tattered cape with skull motif. TOP: steel with purple cape, luminous aqua sword and glowing aqua eyes. BOTTOM: dark steel, scarlet cape with RED glowing eyes, red spectral sword. No smoke or stray glow outside silhouettes.
```

</details>

## Footman

The built-in OpenAI ImageGen tool produced two source sheets for this piece. The first used the two Wondrous Dawn Knight pose strips as style and orientation references. The second used the new Footman atlas and the Dawn Knight portrait. Both teams share the same silhouette and each has its own colors.

| Use | Player | Opponent |
| --- | --- | --- |
| Directional poses | [poses/footman.webp](../public/images/court/poses/footman.webp) | [poses/red-footman.webp](../public/images/court/poses/red-footman.webp) |
| Lineups and guide | [pieces/footman.webp](../public/images/court/pieces/footman.webp) | [pieces/red-footman.webp](../public/images/court/pieces/red-footman.webp) |
| Portraits | [heroes/footman.webp](../public/images/court/heroes/footman.webp) | [heroes/red-footman.webp](../public/images/court/heroes/red-footman.webp) |

The 1774 × 887 source atlas has blue above red. Its columns already run north, east, south and west. Export each team as four 240 × 240 cells in a single 960 × 240 strip with transparent gutters. Use the south pose for the 240 × 260 lineup cutout. The transparent WebP files use `cwebp -alpha_q 65`. Verify all four silhouettes in the browser after decoding. Split the 1086 × 1448 portrait sheet horizontally and export both portraits at 622 × 412.

### Footman pose prompt

```text
Use case: style-transfer. Edit these two original Wondrous game sprite strips into one new transparent 2D atlas for a DIFFERENT character called Footman. The two references show the elite knight. Match the bold cel-shaded Flash-game fantasy style, chibi proportions, thick inky dark outlines, crisp highlights, and EXACT facing directions. Please redesign the figure as a humble infantry pawn, recognizable instantly as a simpler, shorter, lighter class.
Make a landscape 2:1 atlas of exactly 8 isolated full-body miniatures, FOUR equal square cells across, TWO rows. Top row cobalt BLUE team, bottom row identical RED team. No grid, no labels, real transparent background. All poses centered and scaled consistently, transparent padding around all sides, separate. Each row is a turnaround of the SAME one Footman. From LEFT to RIGHT in EACH row: 1. TRUE REAR view (back of head and back of tunic, no eyes at all, facing directly away), 2. right-facing side profile looking to screen RIGHT, 3. full front facing directly toward the viewer, 4. left-facing side profile looking to screen LEFT. Rotate the entire body, both feet, gear, head.
Character design: oversized plain round silvery steel kettle helmet with a broad downturned brim, bright dome, little brass rivet at crown, no plume and no wings or horns. Two warm honey yellow glowing eyes in deep shadow just below the brim, no other face. Big bright team-colored scarf, team-colored cloth tabard with a cream hem over brown leather belt, gloves and short stout leather boots. Small circular oak buckler with a brass rim and a single big bold cream chevron on a team-colored face. Compact little straight silver short sword. Relaxed confident parade rest. Highly readable at 45px, like a tiny painted chess pawn. Blue scarf, blue shield face and blue tabard in top row become scarlet in bottom row. Minimal details, no extra ornamentation, no cape, no star motif. Strong dark silhouette, polished metal highlights, light from upper left. No floor, bases, scene, background, glow, shadows, outlines around cells, text, grid lines, labels, or cropping. Clear gutters between sprites.
```

### Footman portrait prompt

```text
Use case: stylized-concept. Turn image 1, the original Wondrous Footman model sheet, into a pair of illustrated character portraits. Image 2 shows the exact painterly style and composition of another character, use as style reference ONLY. Do not give the Footman the Knight's wings, armor, stars or plume. Create ONE VERTICAL canvas in 3:4 ratio, TWO full-bleed wide 3:2 illustrations STACKED VERTICALLY, one on top and the other below. Each illustration goes from left edge to right edge with NO margins, frames, separators or lettering. Exactly the same pose twice with matching team palettes. Top image is blue Footman portrait and bottom image is red Footman portrait.
Close portrait of a single adorable chibi medieval guard in an alert, determined, ready pose. Shoulders and head heroically framed, giant plain silver domed kettle helmet with flared brim and tiny gold button on top, completely black face in shadow with only two radiant yellow oval eyes below the brim. Wide vivid BLUE scarf in the top image, RED scarf in lower image. Small round brass-trimmed buckler with a single cream chevron and solid blue field in the top portrait, scarlet field in the lower one, peeking into lower left of each composition. His helmet fills the upper central area, eye-line at each frame's middle, just above the scarf, subject looking slightly to the right. A bright glint on the rim of his helmet. Cheerful blue sky, a distant castle tower wall with a fluttering team banner and radiant golden green leaves in late summer, warm sunlight. Expressive hand-inked lines, dramatic cel-shading, iconic proportions, the same crisp bold dark contours, light catching on gleaming metal, lavish highlights and warm rim lighting as the provided premium Flash style RPG art. Each portrait is full frame, subject clear and unmistakable at 90px wide. No text, no watermark, no border, no divider, no other characters.
```
