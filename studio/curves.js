import {bounceOut} from '@createjs/tweenjs/src/Ease.js';
import {eases} from 'animejs';
import {easeInOutCirc} from '@motion-canvas/core/lib/tweening/timingFunctions.js';
import {interpolate} from 'shifty';
export const curves = Object.freeze({
  smooth: t=>t*t*(3-2*t),
  bounce: t=>bounceOut(t),
  back: eases.outBack(),
  circular: t=>easeInOutCirc(t),
  accelerate: t=>interpolate({x:0},{x:1},t,'easeInCubic').x
});
