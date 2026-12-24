import {props} from './catalog.js'

// The before/after warnings are intentionally short enough for the in-world HUD.
export const events = [
 ['BUMP','Brace for a bump'],['LEFT','Gust from the left'],['RIGHT','Gust from the right'],
 ['RATTLE','Everything is rattling'],['FLOAT','Going weightless'],['BRAKE','Sudden stop'],
 ['HERD','Stampede!'],['FALL','Look out above!'],['HEAVY','Double gravity'],
 ['SPIN','Watch the spin'],['CATCH','Catch the spare!'],['BOT','Robo-intern inbound'],
 ['SEATS','Musical chairs!'],['RIFT','Portal opening'],['FLIP','Gravity tipping'],['RAIN','Incoming!'],
 ['SURGE','Machine overload'],['DIVE','Take cover!'],
].map(([code,warning],id)=>({id,code,warning}))

// The bonus goal never gates a campaign clear. The delivery mode changes that rule.
export const jobs = [
 ['Block', 'Hold Guard to swat incoming objects.'],
 ['Brace', 'Hold the safety rail through the shaking.'],
 ['Door', 'Work the gate when its light changes.'],
 ['Repair', 'Match the lit fuse, then press Action.'],
 ['Steer', 'Move into the marked lane to steer.'],
 ['Target', 'Grab and throw a ball at the lit target.'],
 ['Pass', 'Pass your drink between hands.'],
 ['Catch', 'Catch a falling drink before it lands.'],
 ['Buddy', 'Hand it to the robot and get it back.'],
 ['Clean', 'Keep at least the marked percentage.'],
 ['Dodge', 'Move the drink out of the path of debris.'],
 ['Serve', 'Set the drink over the glowing coaster.'],
].map(([name,hint],id)=>({id,name,hint}))

// Each cue gives seconds, event and (optionally) strength as a percentage.
// Four prop slots are the local cast: normal, heavy, falling, and runaway.
function scene(name,venue,brief,incident,duration,keep,job,goal,strength,pace,cast,track) {
  const cues=track.split(' ').map(piece=>{
    const [second,code,power]=piece.split('/')
    const event=events.find(e=>e.code===code)
    if(!event) throw new Error('Unknown cue '+piece)
    return {time:+second,event:event.id,power:power?+power/100:1}
  })
  const [verb,quota]=job.split('*')
  const kind=jobs.find(j=>j.name===verb)
  if(!kind) throw new Error('Unknown job '+job)
  return {name,venue,brief,incident,duration,keep,job:kind.id,quota:+quota,goal,strength,pace,cast,cues}
}

export const campaign = [
 scene('Last Call','The Loose Tap','Get one pint through the happy hour crowd.','The pretzels have unionized.',22,60,'Block*2','Bat away two bar snacks',.60,3.8,[0,1,2,5],'3/BUMP/55 7/LEFT/60 12/RATTLE/60 17/RAIN/65 20/BRAKE/60'),
 scene('Grill Issue','Dad’s backyard','The grill has wheels. Dad has opinions.','The chicken would like a word.',24,61,'Dodge*3','Dodge three flying sides',.68,3.5,[2,3,0,21],'3/RIGHT/70 8/HERD/55 13/BUMP 17/LEFT/80 21/DIVE/70'),
 scene('Gate Change','Terminal B, again','Follow the departures board. It is leaving without you.','Your luggage made a full recovery.',26,62,'Door*2','Open the two boarding gates',.69,3.6,[4,9,23,19],'4/BRAKE 9/RAIN 13/LEFT 18/SURGE/70 22/BRAKE/80'),
 scene('Aisle Be Back','Value Village','One broken caster. Four very strong opinions.','Cleanup required in every aisle.',25,63,'Steer*3','Steer through three clear lanes',.76,3.3,[2,7,19,3],'3/BUMP 6/RIGHT 10/SPIN/65 14/BRAKE 18/HERD 22/LEFT'),
 scene('Till Spill Do Us Part','Table fourteen','Carry the toast past a remarkably committed bouquet toss.','The cake has filed for separation.',28,64,'Pass*2','Pass twice during the toast',.71,3.6,[5,6,0,12],'4/RAIN/70 10/SEATS/65 16/BUMP/85 20/DIVE 25/SEATS/80'),
 scene('Party Animal','Confetti Hall','Somebody gave the birthday chicken a whistle.','Happy birthday to the carpet.',25,60,'Catch*1','Catch the surprise party cup',.8,3.2,[6,20,1,3],'3/HERD 8/CATCH 13/RAIN 17/SEATS 22/BUMP'),
 scene('Per My Last Email','Accounts Receivable','Fix three blown fuses before the office robots reorganize you.','Your cup is now a shared resource.',29,64,'Repair*3','Replace three blown fuses',.82,3.3,[7,10,23,12],'3/BOT 9/SURGE 14/RATTLE 19/BRAKE 24/SURGE/105 27/BOT'),
 scene('Spin Class','Suds & Sons','One sock went in. A small storm came out.','The floor needed a rinse anyway.',26,64,'Brace*5','Grip the rail for five seconds',.86,3.1,[9,1,7,19],'3/SPIN/70 8/RATTLE 12/RIGHT 17/SPIN/110 22/SURGE'),
 scene('Split Decision','Lucky Lanes','The balls have decided to go for a strike on you.','Gutter. Technically a body of water.',27,65,'Target*2','Hit the two return switches',.88,3.3,[8,9,0,2],'3/BUMP 8/DIVE 12/BRAKE 17/RAIN/70 21/LEFT 25/DIVE'),
 scene('Going Down','Lift number four','Keep the elevator doors open for the last passenger.','The lift went up. Your drink went down.',28,66,'Door*3','Work three elevator doors',.84,3.5,[4,12,23,7],'4/SURGE 8/FLOAT/70 14/HEAVY/75 19/BRAKE 24/RATTLE'),
 scene('Catch of the Day','Pier nine','The seafood is fresh enough to fight back.','The fish are asking for a refund.',28,66,'Serve*2','Serve the two dock workers',.87,3,[13,18,19,21],'4/LEFT 8/RAIN 13/RIGHT 17/HERD 21/BUMP 25/RAIN'),
 scene('Mic Drop','The Key of Nope','The robot bartender has requested a duet.','The audience loved the wet bit.',27,67,'Buddy*1','Trust the robot for one handoff',.9,3.2,[23,12,2,5],'3/BOT 8/RATTLE 13/SEATS 18/DIVE 22/SEATS/115 25/BRAKE'),
 scene('Foam Alone','The brewery','Two hundred barrels of pressure and no adult supervision.','The foam has been promoted.',30,68,'Clean*86','Keep at least 86%',.92,3.1,[0,7,10,1],'3/RATTLE 8/SURGE 13/FLOAT 18/CATCH 23/RAIN 27/SURGE/120'),

 scene('Bull Shift','The Rusty Spur','Hold the rail and give the bull your least frightened smile.','The bull is under new management.',29,62,'Brace*7','Hang on for seven seconds',.98,3.1,[9,0,22,3],'3/BUMP 6/SPIN/78 10/BUMP/125 14/LEFT 17/RATTLE 21/SPIN 25/BUMP/130'),
 scene('Express Distress','The 9:05 Maglev','Change carriages at six hundred kilometres an hour.','The quiet car has opinions.',30,67,'Door*3','Cycle three carriage doors',.94,3,[4,23,19,0],'4/BRAKE 8/LEFT 12/SURGE 17/RIGHT 21/BRAKE/125 26/RAIN'),
 scene('Tray Table Trouble','Flight 404','The seat belt light is on. So is the toaster.','Your tray table has been diverted.',31,66,'Serve*3','Serve three nervous passengers',.97,3,[7,4,0,12],'3/RATTLE 8/FLOAT 13/BUMP/115 17/HEAVY 21/DIVE 25/RAIN 29/BRAKE'),
 scene('Loop the Loop','Safety Third Park','You must be this thirsty to ride.','A souvenir photo is available at the exit.',29,65,'Pass*3','Switch hands three times',1.04,3.2,[9,20,1,23],'3/BRAKE 7/DIVE 10/FLOAT 14/FLIP/55 17/HEAVY 21/SPIN 25/BRAKE'),
 scene('Wax On, Pint Off','Deluxe car wash','Repair the brushes before they polish you into a smaller person.','Now featuring interior shampoo.',30,69,'Repair*4','Reset four brush motors',.96,3,[1,7,10,13],'3/SURGE 7/LEFT 12/RIGHT 16/RAIN 20/SURGE 24/RATTLE 27/LEFT'),
 scene('Knot Today','Howler Gorge','The bridge is technically still a bridge.','That was the load-bearing knot.',32,67,'Dodge*5','Dodge five bridge souvenirs',1.01,2.95,[3,9,19,21],'4/LEFT 8/RIGHT 12/BUMP 16/HERD 21/FALL/80 26/RIGHT/120 29/FALL'),
 scene('Truck Luck','Monster motor show','Co-pilot the truck. The driver is a chicken.','The parking brake was decorative.',30,68,'Steer*4','Call four turns',1.08,2.95,[22,10,9,8],'3/RATTLE 6/BUMP 11/BRAKE 15/LEFT 19/BUMP/125 22/SURGE 26/DIVE'),
 scene('Swamp Thing','Bayou express','One propeller and a whole lot of unsolicited wildlife.','The fish are now licensed pilots.',31,69,'Block*4','Swat four swamp hazards',1.05,2.85,[13,21,1,3],'3/RIGHT 7/HERD 12/RAIN 17/SPIN 22/LEFT 26/HERD/130 29/BRAKE'),
 scene('Cable Unstable','Summit gondola','The view is breathtaking. So is the maintenance record.','Snow has entered the chat.',33,70,'Catch*2','Rescue both falling cups',1.02,3.05,[18,9,23,4],'3/LEFT 7/CATCH 12/SURGE 17/RATTLE 21/CATCH 25/RIGHT 30/FALL'),
 scene('Canal You Not','The Grand Canal','A romantic crossing. A very competitive fish market.','Venice has gained a new canal.',30,71,'Target*2','Open the locks with two throws',1.04,2.95,[13,5,1,0],'3/BUMP 9/LEFT 13/HERD 17/BRAKE 21/RIGHT 25/RAIN 28/SPIN/80'),
 scene('Sub Standard','Depth 300','Seal the hatches and try to stay drier than the captain.','The submarine is now a water feature.',33,68,'Door*4','Seal four hatches',1.1,2.9,[10,13,18,7],'3/HEAVY 8/RATTLE 12/SURGE 16/BRAKE 20/RAIN 24/LEFT 29/FLOAT'),
 scene('Mine Your Drink','Cart B','Take the scenic track. The other one is missing.','Your beverage is now a mineral deposit.',31,70,'Steer*4','Guide the cart past four forks',1.13,2.8,[15,10,19,8],'3/BUMP 7/LEFT 11/DIVE 15/FALL 19/RIGHT 22/BRAKE 26/RATTLE 29/DIVE'),
 scene('Human Cannonball','The big top','Let the robot hold it through the launch. What could go wrong?','Your drink made it farther than you.',32,70,'Buddy*2','Complete two robot handoffs',1.15,2.8,[20,6,12,3],'3/BOT 7/SURGE 11/DIVE/120 15/FLOAT 20/SPIN 24/BOT 28/HEAVY'),

 scene('Faulty Tap','The Loose Tap, again','The happy hour crowd has moved about a metre to the left.','The landlord calls it an open floor plan.',32,68,'Brace*9','Hold the rail for nine seconds',1.14,2.8,[0,12,7,19],'3/RATTLE 7/FALL 12/BUMP 16/LEFT 19/RAIN 23/RATTLE/130 28/FALL'),
 scene('Twister Sister','Dad’s airborne yard','Barbecue season has achieved lift.','That lawn chair landed three counties over.',34,69,'Block*5','Deflect five flying picnic items',1.17,2.76,[12,3,2,21],'3/LEFT 7/SPIN 12/HERD 17/RIGHT/125 22/SEATS 26/SPIN 31/RAIN'),
 scene('Walk the Plank','The S.S. Questionable','Bail out the ship. Do not bail out the glass.','The captain went down with the chips.',34,70,'Serve*3','Serve three pirates on deck',1.14,2.83,[14,13,9,19],'3/RIGHT 8/BUMP 12/LEFT 16/RAIN 20/DIVE 24/RIGHT 29/FALL 32/BRAKE'),
 scene('Lava You Later','Mount Mild Concern','Get the second cup out before the mountain burps.','The volcano is now technically a hot tub.',33,69,'Catch*2','Catch both emergency pours',1.19,2.74,[17,15,10,18],'3/BUMP 7/CATCH 12/RAIN 17/RATTLE 21/CATCH 25/SURGE 29/FALL/120'),
 scene('Cold Feet','Crystal Palace','The chandeliers are developing separation anxiety.','At least the ice survived.',32,71,'Dodge*6','Dodge six falling hazards',1.18,2.72,[18,12,5,23],'3/FALL 8/LEFT 12/BRAKE 16/RAIN 20/SPIN 24/FALL 28/HEAVY'),
 scene('Shelf Destruct','Aisle 99','Help the stock robot with its first and last inventory.','Your item is out for delivery. Duck.',33,72,'Repair*4','Fix the conveyor four times',1.16,2.68,[19,7,8,12],'3/SURGE 7/BOT 11/RAIN 16/FALL 20/BRAKE 24/RATTLE 28/RAIN/120 31/SURGE'),
 scene('Small Fry','Giant test kitchen','Everything on the counter is bigger than your first apartment.','The chef has mistaken you for garnish.',34,71,'Target*3','Hit the blender controls',1.2,2.77,[2,7,6,3],'3/HERD 8/SPIN 13/SURGE 17/BUMP 21/DIVE 26/RAIN 30/SPIN/120'),
 scene('Beach Please','Boardwalk','Evacuate the beach chairs before the ocean does it for you.','Congratulations. You own a swim-up bar.',35,70,'Pass*4','Make four dry handoffs',1.23,2.7,[20,1,13,12],'3/SEATS 8/RIGHT 12/HERD 17/DIVE 21/LEFT 25/FALL 29/SEATS 32/RAIN'),
 scene('Short Fuse','Spark Works','Stop the rocket line. It is making plans for the moon.','The grand finale arrived early.',34,71,'Repair*5','Pull five hot fuses',1.21,2.63,[17,23,22,19],'3/BUMP 7/SURGE 11/DIVE 15/RAIN 20/RATTLE 24/SURGE 28/FLOAT 31/FALL'),
 scene('Snow Refunds','Peak panic','Ski straight through a poorly timed mountain.','The rescue dog found your tip.',34,72,'Steer*5','Avoid five snowbanks',1.22,2.67,[18,9,4,1],'3/LEFT 7/RIGHT 12/BUMP 16/RATTLE 21/LEFT 25/BRAKE 29/FALL 32/DIVE'),
 scene('Udder Space','Tractor beam ranch','The cows have been upgraded to first class.','The aliens are lactose intolerant.',35,70,'Buddy*2','Trade with the robot twice',1.25,2.72,[11,3,1,9],'3/BOT 7/FLOAT 11/HERD 15/FLIP/60 20/BOT 24/HEAVY 29/RIFT 32/FLOAT'),
 scene('Tank You Very Much','City aquarium','Close the flood doors. Ignore the fish asking for directions.','The gift shop is now a coral reef.',36,72,'Door*4','Close four flood doors',1.24,2.58,[13,18,20,1],'3/RAIN 8/LEFT 13/FALL 17/BRAKE 21/HERD 26/RIGHT 30/SURGE 34/RAIN'),
 scene('Wrecking Crew','Rubble Plaza','The demolition robot has located your coaster.','The site foreman is a toaster now.',35,73,'Clean*85','Finish with 85% or more',1.3,2.56,[10,8,22,7],'3/BOT 7/BUMP 12/FALL 17/SURGE 21/RATTLE 25/DIVE 29/BOT 32/FALL/120'),

 scene('Jurassic Pour','Cretaceous commuter','Ride a very big lizard with a very small attention span.','The fossils will remember this.',34,68,'Brace*10','Ride the rail for ten seconds',1.24,2.65,[16,14,15,3],'3/BUMP 7/HERD 12/DIVE 16/LEFT 20/BUMP/125 24/HERD 28/SPIN 31/RATTLE'),
 scene('Sir Spills-a-Lot','The royal lists','Lend a hand at the least organized tournament in history.','The king has revoked your coaster.',36,72,'Target*3','Hit three shield targets',1.26,2.67,[14,12,9,5],'4/DIVE 8/RIGHT 13/BUMP 17/RAIN 21/LEFT 25/DIVE 29/HEAVY 33/BRAKE'),
 scene('Dead on Aisle Five','The midnight mart','They came for brains. We only have frozen peas.','You are now an expired item.',35,72,'Door*4','Shut four doors on the undead',1.27,2.55,[14,2,3,7],'3/HERD 8/BUMP 12/SURGE 16/HERD/120 20/RIGHT 24/SEATS 29/FALL 32/BRAKE'),
 scene('Monster Tab','Tiny downtown','The skyline is being used as a xylophone.','The insurance form needs another page.',37,71,'Dodge*7','Dodge seven pieces of skyline',1.31,2.47,[16,19,8,22],'3/RATTLE 8/FALL 13/LEFT 17/BUMP 21/RAIN 25/DIVE 30/FALL/115 34/HERD'),
 scene('Armchair General','Castle Upended','Defend the keep from aggressive upholstery.','The throne has been rehomed.',36,73,'Block*6','Block six incoming projectiles',1.27,2.49,[12,14,5,9],'3/SEATS 7/RIGHT 12/RAIN 16/SEATS/120 20/LEFT 24/FALL 28/DIVE 32/SEATS'),
 scene('Houston, Hold This','Launch pad 6','The launch checklist ends with a question mark.','The cup has left the atmosphere.',37,70,'Pass*4','Make four flight handoffs',1.29,2.61,[10,23,17,4],'3/SURGE 7/RATTLE 11/HEAVY 16/DIVE 20/FLOAT 24/SPIN 28/CATCH 33/FLIP/75'),
 scene('Rock Bottom','Asteroid belt','Find a gap. The rocks are looking for you.','That one was named after you.',38,72,'Steer*5','Plot five safe vectors',1.32,2.48,[15,17,11,18],'3/LEFT 7/RAIN 11/RIGHT 16/FLOAT 20/DIVE 25/RAIN 30/SPIN 34/RIFT'),
 scene('Space Cadet','Orbital break room','Newton is on lunch. Catch the spare drinks.','The air filters taste different now.',37,71,'Catch*3','Rescue three loose drinks',1.3,2.52,[10,11,7,23],'3/FLOAT 6/CATCH 11/FLIP/70 16/CATCH 21/FLOAT 25/RIFT 29/CATCH 34/HEAVY'),
 scene('A Brief History of Foam','Yesterday and tomorrow','Repair a portal before it invents another Monday.','You spilled this three centuries ago.',38,72,'Repair*5','Stabilize five time circuits',1.32,2.45,[23,16,14,11],'3/RIFT 7/HERD 12/SURGE 17/FLIP/70 21/RIFT 25/SEATS 30/BOT 34/RIFT/120'),
 scene('Downside Up','The inverted tea room','The ceiling is set for tea. Mind the furniture.','The carpet above you is furious.',36,70,'Serve*4','Serve four inverted tables',1.34,2.55,[6,12,1,23],'3/SPIN 7/FLIP/80 12/SEATS 16/FLOAT 20/RIGHT 24/FLIP/90 28/RAIN 32/HEAVY'),
 scene('Lunar Boogie','Moon disco','Dance through the lightest night of your life.','One small step for a mop.',37,72,'Buddy*3','Survive three robot exchanges',1.35,2.5,[11,20,12,8],'3/BOT 7/SEATS 11/FLOAT 15/BOT 20/SPIN 24/SEATS 28/BOT 32/RIFT 35/BRAKE'),
 scene('The Last Judgment','High court of the gods','Plead your case to an unreasonable cloud.','Guilty of spilling in the first degree.',40,73,'Target*4','Hit four celestial seals',1.37,2.46,[17,14,23,5],'3/HEAVY 7/DIVE 11/LEFT 15/RAIN 20/RIFT 24/RIGHT 28/FLIP/85 33/FALL 37/SURGE'),
 scene('Last Call, Forever','End of the universe','The stars are going out. You still have a tab.','The universe has asked for separate checks.',42,75,'Clean*87','Save the legendary 87%',1.4,2.4,[17,15,11,16],'3/RIFT 7/BUMP 11/RAIN 15/FLOAT 19/HERD 23/SPIN 27/CATCH 31/FLIP/85 35/FALL 39/RIFT/130'),
].map((level,id)=>({...level,id,chapter:Math.floor(id/13)}))

export function daily(date=new Date()){
  const key=date.toISOString().slice(0,10)
  let seed=Math.floor(Date.parse(key)/86400000)
  const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const level=Math.floor(next()*1e6)%campaign.length
  const glass=Math.floor(next()*14)
  const masks=[0,1,2,4,8,16,32,64,256,1024,2048,4096]
  const mask=masks[Math.floor(next()*masks.length)]
  const order=campaign[level].cast.slice()
  order.push(Math.floor(next()*props.length))
  const cues=campaign[level].cues.map(c=>({...c,power:.75+next()*.43}))
  return {key,level,glass,drink:1,mask,cast:order.slice(1),cues,seed:seed%8388607}
}

