// Stable IDs are array positions. Append new items so old saves keep their unlocks.
export const modes = [
  ['Campaign','Tour all 52 disasters. Finish above the house minimum to open the next stop.','route'],
  ['Endless Chaos','Last as long as you can. The director keeps raising the stakes.','infinity'],
  ['Perfect Pint','Even a fraction of a millilitre ends your run.','droplet'],
  ['Double Fisting','Two full glasses. Protect both. Use the arrows for the second glass.','pair'],
  ['Bartender Delivery','Move over each glowing coaster and serve before last call.','bell'],
  ['Zero Gravity','Catch the floating drops. Momentum matters more than tilt.','planet'],
  ['Tiny Glass, Big Problems','A perilously full espresso cup. Absolutely no room for error.','cup'],
  ['Party Mode','Pass the device between players for quick, unpredictable rounds.','group'],
  ['Cooperative','One player balances. A partner on the same keyboard guards and operates the controls.','hands'],
  ['Competitive','Take turns with the same loadout and hazards. Most liquid wins.','trophy'],
  ['Sandbox','Choose the location, hazard mix, intensity, and house rules.','sliders'],
  ['Relaxation','No timer, no attacks. Pour, toss, refill and explore at your own pace.','sun'],
  ['Daily Spill','One seeded course, shared worldwide. Changes at midnight UTC.','calendar'],
].map(([name,desc,icon],id)=>({id,name,desc,icon}))

export const chapters = ['Everyday Disasters','Extreme Transportation','Environmental Chaos','Complete Absurdity']
// One script for the page and the physical signs in the headset.
export const barLines=[
  {clip:'bar-welcome',words:'Welcome to the Loose Tap!',duration:2.15},
  {clip:'bar-what-a-save',words:'Oh, what a save!',duration:1.7},
  {clip:'bar-howd-you',words:"How'd you save that?",duration:1.7},
  {clip:'bar-survived',words:'Glass survived!',duration:1.55},
  {clip:'bar-mop',words:'[laughs] The mop gets a night off!',duration:2.5},
]
export const ranks = ['Butterfingers','Casual Beverage Holder','Amateur Pint Protector','Certified Cup Custodian','Senior Slosh Engineer','Master of Liquid Dynamics','Guardian of the Goblet','Supreme Beverage Overlord']
export const props = ['Pretzel','Rubber duck','Tomato','Chicken','Suitcase','Bouquet','Cake','Toaster','Bowling ball','Boot','Wrench','Flying saucer','Chair','Fish','Skull','Asteroid','Tiny dinosaur','Meteor','Iceberg','Parcel','Beach ball','Angry bee','Traffic cone','Alarm clock']

// name, tasting note, RGB, foam RGB, density, viscosity, carbonation, froth,
// ice count, instability, radiance, opacity, unlock stamps, alcohol, pearls
export const drinks = [
 ['Last Call Lager','Golden, foamy, insured against nothing.',0xff980c,0xfff1cd,1.01,1.0,.84,.86,0,0,0,.86,0,1],
 ['Designated Driver','All the head. None of the homework.',0xffaa0c,0xfff1cf,1.01,1,.84,.86,0,0,0,.86,0],
 ['Cola Liability','A dental emergency over ice.',0xa03214,0xf9c789,1.04,1.08,.96,.26,3,0,0,.78,0],
 ['Tap Water','Locally sourced from a tap.',0x78dafa,0xffffff,1,.87,0,0,2,0,0,.43,0],
 ['Deadline Coffee','Brewed yesterday. Due today.',0x67280b,0xfbc690,1.02,1.24,.01,.23,0,0,0,.95,0],
 ['Tea Minus Ten','One small sip for nobody.',0xc04e10,0xffe4af,1,.95,0,.015,1,0,0,.66,1],
 ['Emergency Strawberry','Milkshake thick enough to file a claim.',0xff5a85,0xffd8de,1.13,4.8,0,.64,0,0,0,.99,2],
 ['Banana Slip','Smoothie with its own legal team.',0xffcc30,0xffebad,1.11,3.7,0,.38,1,0,0,.98,3],
 ['Boba Fide','Tapioca with a questionable alibi.',0xcd7b35,0xffdfb2,1.08,2.1,.08,.26,3,0,0,.71,4,0,true],
 ['Choc & Awe','A mug full of blanket weather.',0x8d391a,0xffdbb0,1.13,2.8,0,.78,0,0,0,.98,5],
 ['Panic Button','The energy drink that needs a nap.',0xb5ff16,0xe3ff9a,1.02,.93,1.58,.31,1,.035,.38,.82,6],
 ['Lab Sample B','Please return the beaker.',0x0cffa3,0xd0ffea,1.09,.77,.3,.1,0,.065,1.16,.73,7],
 ['Alien Custard','It knows when you blink.',0x9233ff,0xe3aeff,1.3,1.5,1.2,.56,0,.19,1.04,.85,8],
 ['Root Insurance','Soda float with a deductible.',0x913810,0xffeaaf,1.08,1.66,1.2,.74,2,0,0,.91,9],
 ['Peach Meltdown','Iced tea, geothermal aftertaste.',0xff7542,0xffdfb0,1.02,1.1,.02,.07,4,0,0,.72,10],
 ['Stout of Order','Dark roast and a very light head.',0x4c190a,0xffd48c,1.06,1.86,.48,.9,0,0,0,.99,11,1],
 ['Cucumber Witness','Sparkling water in hiding.',0x5bdf92,0xe5ffcf,1,.91,1.06,0,3,0,0,.48,12],
 ['Lavender Static','A nervous little lemonade.',0xaa79ff,0xf6e6ff,1.11,1.16,1.22,.19,2,.055,.12,.64,14],
 ['Mango Boba','Sixteen tiny passengers.',0xff8e0f,0xffed98,1.14,2.48,.04,.35,2,0,0,.72,16,0,true],
 ['Poolside Punch','Now with extra lifeguard.',0x04c8eb,0xdaf4ff,1.04,1.32,.7,.18,4,0,.18,.68,18],
 ['Red Alert','The cherry soda that cried wolf.',0xff1b1f,0xffcbb0,1.08,.92,1.7,.48,1,.085,.15,.8,20],
 ['Matcha Mayday','A perfectly calm emergency.',0x90bc2f,0xd6ea91,1.12,2.9,0,.58,3,0,0,.96,23],
 ['Supernova Fizz','Best before the end of time.',0xff2884,0xffb0ce,1.03,.8,1.9,.25,0,.14,.88,.76,26],
 ['Dark Matter','Please keep away from ordinary spoons.',0x5e32ad,0xb589ff,1.65,1.15,.6,.36,2,.21,1.65,.94,30],
].map(([name,note,color,head,density,viscosity,carbonation,froth,ice,volatile,glow,opacity,unlock,alcohol=0,pearls=false],id)=>({id,name,note,color,head,density,viscosity,carbonation,froth,ice,volatile,glow,opacity,unlock,alcohol:!!alcohol,pearls}))

// Radii, depth and stem in mm, empty weight in grams. Grip is a multiplier,
// center is the fraction of the bowl height where the mass is concentrated.
const handle=1, solid=2, horn=4, facets=8, pail=16, gold=32, straw=64, orbit=128
export const glasses = [
 ['Pub Pint',30,38,43,155,10,290,.44,568,.935,4.8,1,1,0xffbf46,0,0],
 ['Red Party Cup',28,39,47,121,4,14,.46,473,.88,16,.91,.94,0xec272d,solid,0],
 ['Tankard',42,46,46,147,11,635,.37,750,.88,7.2,1.32,.84,0xffb126,handle|facets|gold,1],
 ['Martini Glass',5,35,67,72,98,160,.69,210,.91,3.1,.84,1.75,0xf9c857,0,3],
 ['Champagne Flute',15,24,22,137,87,125,.63,180,.96,2.6,.82,1.27,0xffcc89,0,4],
 ['World’s Okayest Mug',38,39,40,89,7,320,.4,355,.9,5.6,1.21,.97,0x08a694,handle|solid,0],
 ['Shot Glass',19,21,23,49,12,72,.32,60,.95,4.2,1.08,1.37,0xeeaf41,facets,5],
 ['Retired Fishbowl',51,94,71,141,9,752,.53,2800,.86,4.6,.85,1.48,0xffb448,0,6],
 ['Skyscraper',24,28,32,288,16,270,.73,651,.982,3.6,.76,1.54,0xf33246,straw,7],
 ['Tiny Espresso',21,25,29,44,5,88,.43,73,.973,5.4,.77,1.69,0xff713d,handle|solid,8],
 ['Ceremonial Goblet',28,66,62,126,79,783,.61,1120,.918,6,1.04,1.46,0xffb318,facets|gold,9],
 ['Mead Horn',10,31,48,176,58,249,.7,532,.947,7.3,.78,1.36,0xe8b568,horn|solid|gold,10],
 ['Soup Saucer',44,69,84,26,6,192,.26,265,.74,3.9,.85,2.18,0x357cd5,solid|gold,11],
 ['Open Bucket',82,98,110,181,8,548,.51,5000,.92,13,.81,1.62,0xb7c4d4,pail|solid,12],
 ['Orbit Flask',36,58,28,132,13,413,.49,925,.902,9.2,1.14,.86,0x35ebfe,orbit,13],
 ['Sundae Dish',24,48,56,85,43,378,.56,490,.881,4.3,.95,1.22,0xff5991,facets|straw,14],
 ['The Long Pour',26,29,34,202,12,369,.58,560,.958,4.9,.92,1.12,0xdeebff,facets,15],
 ['Pineapple Cooler',34,55,37,116,8,240,.55,710,.91,8.5,1.09,1.06,0xf2af17,solid|facets|straw,16],
 ['Milk Carton Deluxe',31,36,32,142,4,34,.52,485,.939,11.6,.8,1.07,0x319de3,facets|solid|straw,18],
 ['Blue Enamel',35,43,45,98,3,126,.42,425,.897,12.4,1.28,.92,0x1950af,handle|solid|gold,20],
 ['Punch Chalice',47,75,86,97,62,689,.64,1450,.89,5.2,.88,1.71,0xf98122,gold,22],
 ['Moon Boot',29,46,51,166,12,496,.36,895,.943,6.3,.96,1.24,0xefeecc,facets|handle|orbit,24],
 ['Spare Thimble',11,13,15,28,4,16,.39,14,.982,9.8,.67,2.31,0xd8c1a2,solid|facets|gold,27],
 ['The Final Grail',23,53,64,115,112,910,.82,779,.966,8.1,.73,2.03,0xffae16,gold|facets|orbit,30],
].map(([name,bottom,belly,rim,height,stem,mass,center,capacity,fill,strength,grip,difficulty,trim,flags,unlock],id)=>({id,name,bottom,belly,rim,height,stem,mass,center,capacity,fill,strength,grip,difficulty,trim,flags,unlock}))

export const modifiers = [
 ['Double gravity','Twice the weight and shorter catches.',1],
 ['Low gravity','Longer flights. Slow, treacherous waves.',1],
 ['Rogue gravity','Down changes direction.',5],
 ['Butter fingers','Everything has been freshly buttered.',2],
 ['Maximum fizz','Triple carbonation stirs the surface.',3],
 ['Icebergs','Oversized ice hits the rim.',4],
 ['Needle glass','A smaller grip with a taller center of mass.',6],
 ['Invisible liquid','Trust the gauge and the sound.',7],
 ['Crosswind','Unexpected gusts with a tell.',8],
 ['One hand','No brace, no pass, no teammate.',9],
 ['Moving floor','Continuous sway under the glass.',10],
 ['Robo-intern','Your assistant grabs the wheel.',12],
 ['Shapeshifter','The vessel changes under your hand.',15],
].map(([name,desc,unlock],id)=>({id,name,desc,unlock,bit:1<<id}))

export const gloves = [
 ['House cream',0xffeac3,0],['Chili red',0xe82931,2],['Electric lime',0xc4ee2a,5],['Deep blue',0x2665ef,8],
 ['Bubblegum',0xff74bd,11],['Wasabi',0x00a66a,16],['Fool’s gold',0xffaa11,21],['Event horizon',0x271e3c,29],
].map(([name,color,unlock],id)=>({id,name,color,unlock}))
export const outfits = [
 ['Bar staff',0xbd1d29,0],['Flight crew',0x1e416e,3],['Safety third',0xff8723,6],['Lawn party',0x168a79,10],
 ['Knight shift',0x787993,14],['Space suit',0xefecde,19],['Cosmic royalty',0x743bcb,25],['Last orders',0x222027,32],
].map(([name,color,unlock],id)=>({id,name,color,unlock}))
export const hex = n => '#'+n.toString(16).padStart(6,'0')

