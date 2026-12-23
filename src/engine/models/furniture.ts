/**
 * Furniture models for the inside of the casita: one factory per id in FURNITURE_MODELS
 * (src/data/modelKit.ts). Colour slots arrive as params c0, c1, c2 in the order of each model's
 * `colors`. Conventions (the room places pieces by these):
 *  - floor / surface / rug: base at y = 0, centred on the footprint, FRONT facing +z; the model
 *    stays inside its footprint (w × d cells of 0.5 units).
 *  - wallhang: the BACK of the piece on the plane z = 0, the piece coming out toward +z, centred on
 *    x, and y = 0 at the vertical CENTRE of the piece (the room hangs it at the right height).
 */
import './furniture/big';
import './furniture/cozy';
import './furniture/small';
import './furniture/showpieces';
import './furniture/garden_plants';
import './furniture/garden_play';
import './furniture/potions';
import './furniture/library';
import './furniture/captain';
import './furniture/castle';
import './furniture/dino';
import './furniture/secrets';
import './furniture/campaign';
import './furniture/campaign_ultra';
import './furniture/laguna';
import './furniture/fiesta';
