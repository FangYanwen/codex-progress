import { petIds } from '../../../shared/pets'
import { clips, exposure, frame, poseSeconds, transitionFrame } from './clips.js'
import { smooth } from './skeleton.js'

// The scene clock pauses when the panel is hidden. No timers, requests or
// progress mutations are involved in selecting a drawing.
const thinking = new Set(['plan','read','review','contract','test','debug','search','web',
  'data','perf','logs','charts','privacy','preview','compare','spec','scan'])
const waiting = new Set(['confirm','wait','toolWait'])
const quick = new Set(['code','terminal','sql','work'])
const tau = Math.PI * 2
// A nominal 6.5 s can land just below the boundary after many frame deltas.
const epsilon = 1e-8
const heights = { deepseek:177, gpt:176, gemini:171 }
const waveSpeed = { deepseek:.88, gpt:1, gemini:1.12 }

function faceDirection(dx, dy, last) {
  if (dx*dx + dy*dy < 68*68) return null
  const angle = Math.atan2(dx,-dy)*16/tau
  // Retain the current sector a little beyond its edge to stop boundary flutter.
  const delta = (angle - last + 24) % 16 - 8
  if (last != null && Math.abs(delta) < .61) return last
  return (Math.round(angle)+16)%16
}

export function createPlayer() {
  let current, phase, since = 0, mealAt = 0, nextMeal = 0, eating = false
  let gesture, gestureAt = 0
  let shown, target, transition, lastFrame = 0
  let gaze = null, gazeAt = 0, gazeTarget = null
  function clearGaze() { gaze = gazeTarget = null; gazeAt = 0 }

  // Use the beginning of the turn to put the hands down. Hand control back
  // to the directional drawings before the first stride, even on a short path.
  function leaveDesk(scene, p) {
    if (target !== 'leaving') {
      transition = shown && shown.id === p.cel.id && target !== 'idle' && target !== 'gaze'
        ? { from:shown, start:scene.t } : undefined
      shown = undefined
      target = 'leaving'
    }
    if (!transition) return
    const q = (scene.t - transition.start) / poseSeconds
    if (scene.alert || p.step || q >= 1 - epsilon) {
      transition = undefined
      return
    }
    const {id,unit} = p.cel
    if (q < .28) p.cel = { ...transitionFrame(id,transition.from,'idle',q), id, unit }
    else if (q < .44) p.cel = { ...frame('idle',0), id, unit }
    p.transition = 'turn'
  }

  // A character uses the same atlas for every pose. Never carry a cel across actors.
  function changePose(scene, s) {
    const p = scene.people[0]
    if (scene.transfer || ['move','return','halt'].includes(scene.mode)) {
      leaveDesk(scene,p)
      return
    }
    if (target === 'leaving') {
      target = 'idle'
      transition = undefined
    }
    const next = p.cel.name
    const cue = scene.feedback
    const direct = !s.animate || s.alert || cue?.kind === 'pet' ||
      next === 'gaze' || (target === 'gaze' && next === 'idle') || (shown && shown.id !== p.cel.id)
    if (direct || !target) transition = undefined
    else if (next !== target) {
      // Align with the prop's midpoint, or with the scheduled start of a
      // one-shot action. Keep every frame of the action itself available.
      let start = scene.t
      if (cue && cue.age < 0) start -= poseSeconds + cue.age
      else if (eating) start = mealAt - poseSeconds
      else if (scene.poseAge >= 0 && scene.poseAge <= scene.t - lastFrame) start -= scene.poseAge
      transition = { from:shown ?? frame('idle',0), start }
      if (s.work && !cue && !eating) gestureAt = start + poseSeconds
    }
    target = next
    if (transition) {
      const q = (scene.t - transition.start) / poseSeconds
      if (q >= 1 - epsilon) transition = undefined
      else {
        const {id,unit} = p.cel
        p.cel = { ...transitionFrame(id,transition.from,next,q), id, unit }
        p.transition = next
        scene.moving = true
        // Only returning from an interaction needs a fresh prop fade. A job
        // switch already supplies its own 780 ms envelope in the director.
        if (!scene.prior) {
          const strength = smooth(.5,1,q)
          if (p.grips) for (const item of p.grips) item.opacity *= strength
          if (p.cup) p.cup *= strength
        }
      }
    }
    shown = p.cel
  }

  function play(scene, s, pointer) {
    const t = scene.t
    const changed = !current || current.instance !== s.instance || current.step !== s.step ||
      current.index !== s.index || current.tool !== s.tool || current.pose !== s.pose ||
      current.work !== s.work || current.animate !== s.animate || phase !== scene.mode
    if (changed) {
      current = { ...s }
      // A return or a hand-off must not consume the first frames of a reaction.
      // Start timing the pose (and the first meal) when the actor arrives.
      phase = scene.mode
      since = t
      nextMeal = t + 7
      eating = false
      clearGaze()
    }
    // Begin the body transition before the prop changes hands. Two tools
    // that use the same posture never need a new transition.
    const upcoming = scene.poseAge >= 0 ? scene.tool : scene.gesture
    if (gesture !== upcoming || (changed && !scene.prior)) {
      gesture = upcoming
      gestureAt = t
    }
    const age = t - since
    const single = scene.people.length === 1 && scene.people[0].i === s.index
    const active = single && s.animate && !s.alert && !s.done && scene.mode === 'working'
    const canEat = active && s.easterEggs && petIds[s.index] === 'deepseek' &&
      s.tool !== 'confirm' && !scene.feedback && !scene.prior
    if (!canEat || (eating && t - mealAt >= clips.rice.duration/1000 - epsilon)) eating = false
    if (!s.easterEggs) nextMeal = t + 7
    // Leave a beat of ordinary work between a reaction and a scheduled meal.
    if (scene.feedback) nextMeal = Math.max(nextMeal,t + 2*poseSeconds + .4)
    if (canEat && !eating && t >= nextMeal - poseSeconds - epsilon) {
      // Prepare the hands before the scheduled bite. A reaction may have
      // kept them busy past that time, in which case give them a full lead-in.
      mealAt = t > nextMeal ? t + poseSeconds : nextMeal
      nextMeal = mealAt + 36
      eating = true
    }
    if (!pointer || !single || scene.mode !== 'idle' || scene.feedback || !s.animate ||
        !s.interactive || s.pose !== 'idle') clearGaze()
    else {
      const focus = scene.people[0]
      gazeTarget = faceDirection(pointer.x - focus.x, pointer.y - (focus.y-405), gazeTarget)
      if (gazeTarget == null) clearGaze()
      else if (gaze == null) { gaze = gazeTarget; gazeAt = t }
      else if (gaze !== gazeTarget && t-gazeAt >= .045) {
        const delta = (gazeTarget - gaze + 24)%16 - 8
        gaze = (gaze + Math.sign(delta) + 16)%16
        gazeAt = t
      }
      if (gaze !== gazeTarget) scene.moving = true
    }

    for (const p of scene.people) {
      const id = petIds[p.i]
      function choose(name, index) {
        p.cel = { ...frame(name,index), id, unit:p.scale * 421 / heights[id] }
      }
      function clip(name, time, once=false) {
        choose(name, exposure(name, s.animate ? time : 0, once))
      }
      function emptyHands() {
        p.grips = undefined
        p.cup = 0
      }
      if (p.step) {
        // 6 drawings per half-stride. Both 3 and 9 have gathered feet.
        choose(p.step.sign > 0 ? 'right' : 'left', Math.floor((p.step.s * 6 + 3) % 12))
        continue
      }
      if (scene.transfer || ['move','halt','return'].includes(scene.mode)) {
        // A glance precedes the first stride. During a pass both partners
        // follow the flying card with their eyes, then turn back to the desk.
        const turn = (p.heading + 12) % 8 - 4
        const amount = Math.abs(turn)
        if (amount < .20) choose('idle',0)
        else if (amount > 1.88) choose(turn > 0 ? 'right' : 'left',3)
        else {
          const u = scene.transfer?.u
          const tracking = u != null && u > .22 && u < .78
          const direction = tracking ? 4 : amount < .55 ? 6 : amount < 1.32 ? 5 : 4
          choose('gaze',turn > 0 ? direction : 16-direction)
        }
        continue
      }
      if (s.alert) {
        emptyHands()
        if (s.pose === 'failed') {
          if (!s.animate) choose('failed',5)
          else clip('failed',age,true)
        } else clip('waiting',age*.68)
        continue
      }
      const cue = scene.feedback
      if (cue && s.animate) {
        if (['finished','cheer','catch'].includes(cue.kind)) {
          emptyHands()
          clip('jump',cue.age,true)
          continue
        }
        if (cue.kind === 'wave' || cue.kind === 'greet') {
          emptyHands()
          clip('wave',cue.age*waveSpeed[id],true)
          continue
        }
        if (cue.kind === 'pet') {
          emptyHands()
          clip('idle',1.04 + cue.age*1.3,true)
          continue
        }
      }
      if (eating) {
        emptyHands()
        clip('rice',t-mealAt,true)
        continue
      }
      if (gaze != null) {
        choose('gaze',gaze)
        continue
      }
      if (s.work) {
        // Keep the resting drawing in view while the projection opens. This
        // also prepares its first turn before the actor leaves the desk.
        if (s.animate && p.panel < 1) {
          emptyHands()
          choose('idle',0)
          continue
        }
        const workAge = t - gestureAt
        if (waiting.has(gesture)) clip('waiting',workAge*.86)
        else if (thinking.has(gesture)) clip('review',workAge * (gesture === 'review' ? 1 : .74))
        else clip('typing',workAge * (quick.has(gesture) ? 1 : .65))
      } else if (s.pose === 'wait') clip('waiting',age)
      else clip('idle',age)
    }
    changePose(scene,s)
    lastFrame = t
  }
  return { play, clearGaze }
}
