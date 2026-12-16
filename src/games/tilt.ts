/**
 * Which way is down on the screen, from the device's tilt: the gravity vector
 * in screen axes for the current screen rotation, length 0 (flat) to 1
 * (upright).
 * `angle` is the screen's rotation, as screen.orientation.angle gives it.
 */
export function screenGravity(beta: number, gamma: number, angle: number): { x: number; y: number } {
  const rad = Math.PI / 180;
  // Pull towards the device's own right edge (gamma) and bottom edge (beta),
  // as they sit in portrait.
  const gx = Math.sin(gamma * rad);
  const gy = Math.sin(beta * rad);
  // At 90 the device is turned a quarter anticlockwise: its bottom edge is on
  // the screen's right and its right edge at the screen's top.
  switch (((angle % 360) + 360) % 360) {
    case 90:
      return { x: gy, y: -gx };
    case 180:
      return { x: -gx, y: -gy };
    case 270:
      return { x: -gy, y: gx };
    default:
      return { x: gx, y: gy };
  }
}

