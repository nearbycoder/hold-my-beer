import {icon} from './icons.js'
import {esc,fmt,clock,button} from './ui.js'
import {ranks,glasses,drinks} from './catalog.js'
import {badges} from './progress.js'
import {campaign} from './campaign.js'

const tips={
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
    ['Toss & Catch','Tap Toss twice to juggle. Tap Catch when the spare drink drops.'],
    ['Pass & Buddy','Switch hands with Pass. Buddy can take the drink, but might throw it back.'],
    ['Phone motion','Enable phone tilt in Settings and grant permission when you start. Hold the phone upright and still to set neutral. Pause and resume to recalibrate.']
  ],
  Headset:[
    ['Before playing','Clear your play area. Stay within your configured boundary. Keep real drinks and furniture away from your hands. Virtual props only.'],
    ['Start','Select Enter VR in a supported headset browser. Hold your wrist upright and grip or pinch to calibrate and begin. Sit comfortably and keep both hands in view.'],
    ['Protect','Rotate your wrist slowly. Move your free hand into the path of flying debris. Squeeze to catch and release to throw. Hold the free trigger to brace.'],
    ['Interact','Aim your free controller and press its trigger. Grip near the drink to take it. Pinch near a falling spare to catch.'],
    ['Face buttons','A tosses or catches, X passes near the other hand, Y calls Buddy and B pauses. Trigger resumes. Grip restarts from pause.'],
    ['Tabletop','Choose Tabletop MR where available. Look at a clear table and confirm the green ring. An amber ring indicates a floating virtual surface. Keep your real hands clear. No physical contact is needed.'],
    ['After a run','Trigger continues or retries. Grip restarts. Press X for a slow-motion replay, then trigger to leave it. Exit immersive mode to change options.'],
    ['Comfort','Motion, vignette, miniature view, reach, grip assistance and handedness are adjustable in Settings. Take a break if you feel discomfort.']
  ],
  Friends:[
    ['Party Mode','Take turns for 18 seconds each on one device. Score comes from the liquid saved, style, condition, dodges and bonus.'],
    ['Competitive','All players run the same challenge with the same gear. Highest liquid percentage wins, then score breaks a tie.'],
    ['Cooperative','One player tilts and moves. The second player aims the free hand with arrows, guards with U, braces with P and activates switches with O. A connected standard gamepad can take over the second role.'],
    ['Local play','These modes share a device. In a headset, enter from the round screen, then exit between players to pass the headset safely.'],
  ]
}
export function guide(selected='Desktop'){
  return '<p>Keep as much liquid as you can until time runs out. Bonus goals earn an extra stamp. Never use a real drink with a headset.</p><div class="tabs">'+Object.keys(tips).map(k=>'<button data-help="'+k+'" aria-pressed="'+(k===selected)+'">'+k+'</button>').join('')+'</div>'+
    '<dl class="manual">'+tips[selected].map(([k,d])=>'<div><dt>'+k+'</dt><dd>'+d+'</dd></div>').join('')+'</dl>'+
    '<div class="sheet-actions">'+button('close','Got it','check')+'</div>'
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
export const info='<h4>An independent Blood XR game</h4><p>Hold My Beer is open source. The world, glassware and characters are built from original geometry. The game uses Blood and Blood XR, with sound effects and trailer music made with OpenAI Sound. Typefaces include B612, DM Sans, Anton and Barlow Condensed.</p>'+
  '<p><a href="https://github.com/nearbycoder/hold-my-beer" target="_blank" rel="noopener">Source and contributions ↗</a> · <a href="https://github.com/nearbycoder/hold-my-beer/blob/main/NOTICE" target="_blank" rel="noopener">Licenses ↗</a></p>'+
  '<h4>Privacy</h4><p>Your settings, local player names, unlocks and records stay in this browser. The site caches game files for offline play. Your browser may grant access to motion and XR inputs. The game uses them in memory and never uploads hand tracking, camera video or room geometry.</p>'+
  '<p>Replay clips are made locally from the virtual game camera. Only you can save or share them. Public daily scores are optional. Check the submission screen for the data that is sent. Hosting providers may keep ordinary request logs.</p>'+
  '<p>Clear this site’s browser storage to erase saved games and cached files. No account is required. The game contains fictional beverages. Pick the alcohol-free setting in any mode. Use only virtual drinks and follow your headset safety guidance.</p>'
