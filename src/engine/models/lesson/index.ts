/**
 * The models only the lessons use (`src/data/lessonThings.ts` names them). Not in `../index.ts` on purpose:
 * `src/engine/lesson/` brings them in when a lesson has a 3D picture, so the game itself starts without them.
 */
import './animals';
import './things';
import './food';
import './town';
import './nature';
import './base_food';
import './base_things';
import './weather';
import './base_signs';
