export interface RouteAnimation {
  cycleMs: number;
  drawPortion: number;
  fadeOutStartsAt: number;
  pinPopMs: number;
  pinRadius: number;
  islandBobAmplitudePx: number;
  islandBobPeriodMs: number;
}

export const DEFAULT_ANIMATION: RouteAnimation = {
  cycleMs: 12000,
  drawPortion: 0.72,
  fadeOutStartsAt: 0.97,
  pinPopMs: 360,
  pinRadius: 6,
  islandBobAmplitudePx: 6,
  islandBobPeriodMs: 7000,
};

export interface AnimationFrame {
  progress: number;
  fade: number;
  activeStop: number;
  pinRadii: number[];
  bobY: number;
  travellerVisible: boolean;
}

export function computeFrame(
  elapsedMs: number,
  animation: RouteAnimation,
  stopFractions: readonly number[],
  reducedMotion = false,
): AnimationFrame {
  if (reducedMotion) {
    return {
      progress: 1,
      fade: 1,
      activeStop: -1,
      pinRadii: stopFractions.map(() => animation.pinRadius),
      bobY: 0,
      travellerVisible: false,
    };
  }
  const time = Math.max(0, elapsedMs);
  const phase = (time % animation.cycleMs) / animation.cycleMs;
  const progress = Math.min(phase / animation.drawPortion, 1);
  const fade =
    phase > animation.fadeOutStartsAt
      ? Math.max(0, 1 - (phase - animation.fadeOutStartsAt) / (1 - animation.fadeOutStartsAt))
      : 1;
  let activeStop = -1;
  const pinRadii = stopFractions.map((fraction, index) => {
    if (progress + 1e-6 < fraction) return 0;
    activeStop = index;
    const since = Math.max(0, progress - fraction) * animation.drawPortion * animation.cycleMs;
    const half = animation.pinPopMs / 2;
    const radius =
      since < half
        ? animation.pinRadius * 1.5 * (since / half)
        : since < animation.pinPopMs
          ? animation.pinRadius * (1.5 - (0.5 * (since - half)) / half)
          : animation.pinRadius;
    return radius * fade;
  });
  return {
    progress,
    fade,
    activeStop,
    pinRadii,
    bobY:
      Math.sin((time / animation.islandBobPeriodMs) * Math.PI * 2) * animation.islandBobAmplitudePx,
    travellerVisible: stopFractions.length > 1,
  };
}
