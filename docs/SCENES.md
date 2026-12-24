# Stage coordinates and art direction

The 52 locations have zero-based IDs. Each builds once in Blood, in namespace `beer`. A seated eye is (0, 1.55, 0) looking along -Z pitched down 12 degrees, 62 degree vertical field of view. +X is screen right, +Y up. Stage floor Y=0. Keep the first 1.2m in front of the face clear, including at the sides where hands and HUD go. Main prop at z=-3..-6, y=1.45. No solid geometry inside player. Backdrop wraps around the player: people walk about and turn round, so give the far side of the seat something to walk to (`game/behind.blood`). Pass any water to `Stage.sea`, or it counts as floor. Root transforms supply miniature and MR presentation. Make generous use of detailed, characterful props, stylized saturated colors and layered light. Main chapter palette can vary. Gold and crimson accents tie it together. Avoid lots of triangles, especially for small details. Typical budget 250-700 instances, under 75K triangles for the stage. Shared meshes and materials support cheap batches.

Each chapter function takes (mut s: Stage, mut w: bxr.World, id: u32), id absolute level index. For example `fn everyday(mut s: Stage, mut w: bxr.World, id: u32)`. All calls below are provided by game/stage.blood.

```blood
s.sky(mut w, 0x3763ae, 0xfec988, 0x482121) // sky, horizon and ground in sRGB
let table = s.box(mut w, 0x8a4524, 0.0,0.9,-3.0, 2.2,0.1,1.1)
let head = s.ball(mut w, 0xffc27c, 0.5,1.7,-3.4, 0.4,0.46,0.39)
let lamp = s.lamp(mut w, 0xfdb83c, 0.0,2.4,-3.7, 1.0,0.04,0.05)
let mug = s.can(mut w, 0xff7700, 0.0,1.1,-3.0, 0.2,0.3,0.2)
let light = s.bulb(mut w, 0xf94020, 0.0,2.4,-3.7, 0.12,0.12,0.12)
let hat = s.cone(mut w, 0xf44422, 0.5,2.0,-3.4, 0.32,0.35,0.32)
let rim = s.ring(mut w, 0xfdf620, 0.0,1.25,-3.0, 0.2,0.2,0.2)
let sign = s.sign(mut w, "LAST CALL", 0xffbc22, 0.0,2.25,-4.0, 0.25)
s.tilt(mut w, table, 0.0, 0.1, 0.0) // radians around X, Y, Z
s.animate(w, head, 0, 0.14, 2.1, 1.1) // motion code u32, amplitude, radians per second, phase
let group = s.group(mut w, 0.5,1.7,-3.4) // save old parent
// Parts made now are relative to (0.5,1.7,-3.4)
let part = s.ball(mut w, 0xffeeee, 0.0,0.0,0.0, 0.3,0.3,0.3)
s.animate(w, s.parent, 1, 0.4, 1.0, 0.0) // move the entire group
s.parent = group // restore
```

All sizes above are FULL dimensions with centered origin. can is cylinder, cone points up. Both run along Y. Ring lies in XZ, major diameter 0.90, tube diameter 0.10 before scaling. Lamp and bulb are unlit glowing box and ball. Sign is centered and faces +Z. All return bxr.Entity except sky, tilt, animate. Group returns previous parent. All colors use u32 sRGB hex (0xRRGGBB). Helper `v(x,y,z)` returns math.Vec3. Prefer distinctive file-local prefixes to avoid clashes. Motion follows a sine, codes 0/1/2 for Y/X/Z position, 3/4/5 for tilt about X/Y/Z, 6/7/8 for continuous spin about X/Y/Z (amplitude 1), 9 for a wrap along X from -amplitude to +amplitude, 10 for Z wrap, 11 for falling Y wrap, 12 for disaster collapse, 13 for a flashing light. Motion is attenuated by the comfort slider. Rigid stage never moves the camera.

## Everyday • function everyday

0 crowded neighborhood sports bar, 1 family barbecue, 2 airport terminal, 3 shopping cart supermarket, 4 awkward wedding, 5 birthday party, 6 robot office, 7 laundromat, 8 bowling alley, 9 packed elevator, 10 seaside fish market, 11 karaoke stage, 12 overflowing foam brewery.

## Transit • function transit

13 mechanical bull rodeo, 14 maglev train, 15 airplane turbulence, 16 roller coaster, 17 car wash, 18 rope bridge, 19 monster truck, 20 hovercraft swamp, 21 ski gondola, 22 canal gondola Venice, 23 submarine, 24 runaway mine cart, 25 stunt circus cannon.

## Disaster • function disaster

26 bar earthquake, 27 backyard tornado, 28 sinking pirate ship, 29 erupting volcano, 30 ice palace collapse, 31 merchandise warehouse, 32 miniature giant kitchen, 33 tidal wave beachfront, 34 exploding fireworks factory, 35 avalanche on a snowy mountain, 36 UFO tractor beam dairy farm, 37 shattered aquarium, 38 giant robot demolition site.

## Absurdity • function absurd

39 rampaging dinosaur ride, 40 jousting tournament, 41 zombie supermarket, 42 giant monster city attack, 43 castle furniture siege, 44 rocket launch, 45 asteroid field, 46 space station zero gravity, 47 time portal between eras, 48 surreal upside down tea room, 49 disco on the moon, 50 cosmic courtroom of the gods, 51 end of universe supernova.

