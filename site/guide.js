import {icon} from './icons.js'
import {esc,fmt,clock,button} from './ui.js'
import {ranks,glasses,drinks} from './catalog.js'
import {badges} from './progress.js'
import {campaign} from './campaign.js'

const tips={
  Orders:[
    ['House rules','Every stop moves the glass in its own way, and Buddy tells you how before it starts. Learn the rhythm and lean against it.'],
    ['Lower the glass!','Duck the drink under the striped pole. Hold S or drag Move down. Keep it there until the pole passes.'],
    ['Lift the glass!','Raise the drink over the pole. Hold W or drag Move up. In Double Fisting, Move raises or lowers both drinks.'],
    ['Freeze!','Flying props stop too. Hold your hand in place and keep your wrist steady until the room starts moving again.'],
    ['Hot glass!','Swap hands as soon as you see the warning. Press Q or tap Pass. Buddy and the counter don’t count.'],
    ['Saves & close calls','Bring the beer to the very rim and back without losing any, or let something miss by a finger. Both pay, and both feed your streak.'],
    ['Sound','Set the band, barkeep and effects separately in Settings. The barkeep’s captions work even when muted. Slap the jukebox in the pub to change tunes.'],
    ['Bar tricks','Pass, catch a falling toss or take the glass back from Buddy for one trick bonus between disasters. Job moves still count. A big spill breaks your streak.'],
  ],
  Desktop:[
    ['Drag the scene','Tilt the drink. Release to return to level. Aim the white dot at the gold ring to oppose the current force.'],
    ['W A S D','Move the glass without tipping it. Slide above a coaster and hold steady to serve.'],
    ['Space or right click','Guard just before impact. Rest between blocks.'],
    ['Shift or middle click','Hold the rail between attacks to dampen shocks.'],
    ['E','Operate the gate, throw a held object or use the current switch. Move toward a lit fuse first. Use I J K L for precise free-hand aim.'],
    ['Space + E','Catch incoming debris. Tap E to throw it back.'],
    ['Q / F','Pass between hands or trust the robot with your drink.'],
    ['T / G / X','Toss and catch with T, grab with G or let go with X.'],
    ['Arrows','Tilt the main drink or, in Double Fisting, control the second one. Drag left or right to control each side separately.'],
    ['Esc / R / V','Pause or resume, restart or replay a finished round. H opens this guide.'],
    ['Controller','Left stick tilts, right stick moves. Left bumper holds the rail and right guards. A acts, B tosses, X passes, Y calls Buddy. Start pauses.'],
  ],
  Touch:[
    ['Tilt','Drag gently anywhere on the scene and lift your finger to level the glass. In Double Fisting, drag each side independently.'],
    ['Move','Hold Move and drag in any direction. Slide over glowing coasters or toward a steering lane.'],
    ['Guard & Rail','Hold Guard just before a collision. Use Rail in between to reduce slosh. Use another finger to keep tilting.'],
    ['Action','Open a gate, operate a switch or throw a ball. For repairs or targets, move toward the lit side first.'],
    ['Toss & Catch','Tap Toss again on the way down to juggle. Only a spare counts for a rescue job. Tap Catch when it lights up. Use Move to dodge with both hands full.'],
    ['Pass & Buddy','Switch hands with Pass. Buddy can take the drink, but might throw it back.'],
    ['Phone motion','Enable phone tilt in Settings and grant permission when you start. Hold the phone upright and still to set neutral. Pause and resume to recalibrate.']
  ],
  Headset:[
    ['Before playing','Clear your play area and stay inside your boundary. Keep real drinks and furniture away from your hands. Sitting and standing both work.'],
    ['Training','The first time you enter VR, Buddy walks you through every move in about four minutes. Push TRAINING on the pub counter to do it again.'],
    ['The glass','Reach out and close your hand around it. Wherever your wrist is when you take it counts as level. Open your hand on the counter to put it down, or throw it up and catch it.'],
    ['Your free hand','Swat trouble away, or make a fist to catch it and throw it back. Grab the brass rail when the room shakes. Take the glass with it to swap hands, or hold the glass out to Buddy.'],
    ['Buttons','There are no floating menus. Everything you can choose is a button on the counter, and you push it with your hand. Pointing and pulling the trigger works too.'],
    ['Walking','Left stick walks, right stick turns. Push the right stick forward and let go to teleport. With bare hands, swing your arms to walk, make an L and close it to teleport, and lean a raised thumb to turn. The whole room is yours: throw balls at the target, slap the jukebox and see how far you are on the map.'],
    ['Height and reach','Push FIT ME, then pull the red handle to bring the bar to your height. Hold both arms out and the game learns how long they are. Both are remembered.'],
    ['Breaks','Push BREAK or the B, Y or menu button. Pick the glass up again to carry on. After a round a fresh glass slides down the bar: grab it to try again, or to go to the next stop. Putting a controller down pauses too.'],
    ['Tabletop','In mixed reality the bar stands on your own table. Look at a clear table and confirm the green ring. An amber ring means it will float.'],
    ['Comfort','The view never moves by itself. Turning, walking or teleporting, how far the edges close in and the miniature bar are in Settings. Take a break if you feel unwell.']
  ],
  Friends:[
    ['Party Mode','Take turns for 18 seconds each on one device. Score comes from the liquid saved, style, condition, dodges and bonus.'],
    ['Competitive','All players run the same challenge with the same gear. Highest liquid percentage wins, then score breaks a tie.'],
    ['Cooperative','One player tilts and moves. The second player aims the free hand with arrows, guards with U, braces with P and activates switches with O. A connected standard gamepad can take over the second role.'],
    ['Local play','These modes share a device. In a headset, enter from the round screen, then leave VR between players to pass it on safely.'],
  ]
}
export function guide(selected='Desktop'){
  return '<p>Keep as much liquid as you can until time runs out. Bonus goals earn an extra stamp. Never use a real drink with a headset.</p><div class="tabs">'+Object.keys(tips).map(k=>'<button data-help="'+k+'" aria-pressed="'+(k===selected)+'">'+k+'</button>').join('')+'</div>'+
    '<dl class="manual">'+tips[selected].map(([k,d])=>'<div><dt>'+k+'</dt><dd>'+d+'</dd></div>').join('')+'</dl>'+
    '<div class="sheet-actions">'+button('close','Got it','check')+button('train','Play the training','play','btn outline')+'</div>'
}
export function records(p){
  const totals=[['House stamps',fmt(p.stamps)],['Cleared',p.cleared.length+' / '+campaign.length],['Shifts',fmt(p.runs)],['Wins',fmt(p.wins)],
    ['Perfect pours',fmt(p.perfect)],['Liquid lost',p.ml>999?(p.ml/1000).toFixed(1)+' L':fmt(p.ml)+' ml'],['Catches',fmt(p.catches)],['Blocks',fmt(p.blocked)],['Time',clock(p.time)]]
  return '<dl class="facts">'+totals.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'+
    '<section class="block"><h4>Achievements · '+p.badges.length+' / '+badges.length+'</h4><div class="achievement-list">'+badges.map(b=>{
      const earned=p.badges.includes(b.id)
      return '<div class="'+(earned?'earned':'locked')+'">'+icon(earned?'trophy':'lock')+'<span><b>'+b.name+'</b><small>'+b.hint+'</small></span></div>'
    }).join('')+'</div></section><section class="block"><h4>House ranks</h4><ol>'+ranks.map(x=>'<li>'+x+'</li>').join('')+'</ol></section>'+
    '<div class="sheet-actions">'+button('loadout','View unlocks','cup')+'</div>'
}
export const info='<h4>An independent Blood XR game</h4><p>Hold My Beer is open source. The world, glassware and characters are built from original geometry. The game uses Blood and Blood XR. The barkeep’s lines, Loose Tap Swing, trailer music and recorded effects were made with OpenAI Sound. Three jukebox tunes and the sounds of the room are played from code. Typefaces include B612, DM Sans, Anton and Barlow Condensed.</p>'+
  '<p><a href="https://github.com/nearbycoder/hold-my-beer" target="_blank" rel="noopener">Source and contributions ↗</a> · <a href="https://github.com/nearbycoder/hold-my-beer/blob/main/NOTICE" target="_blank" rel="noopener">Licenses ↗</a></p>'+
  '<h4>Privacy</h4><p>This website counts visitors and page views anonymously. Your settings, local player names, unlocks and records stay in this browser. The site caches game files for offline play. Your browser may grant access to motion and XR inputs. The game uses them in memory and never uploads hand tracking, camera video or room geometry.</p>'+
  '<p>Replay clips are made locally from the virtual game camera. Only you can save or share them. Public daily scores are optional. Check the submission screen for the data that is sent. Hosting providers may keep ordinary request logs.</p>'+
  '<p>Clear this site’s browser storage to erase saved games and cached files. No account is required. The game contains fictional beverages. Pick the alcohol-free setting in any mode. Use only virtual drinks and follow your headset safety guidance.</p>'
