import { game3d } from './game3d.js';
import { ai, cam } from './shader.js';
import { game2d, sim } from './canvas2d.js';
import { page, sort, quiz, chart, map, archive } from './lesson.js';
export const DEMOS = { game3d, ai, cam, game2d, sim, page, sort, quiz, chart, map, archive };
import { landing, dash, kanban, calendar, sheet, docgen, slides, diagram } from './work.js';
Object.assign(DEMOS, { landing, dash, kanban, calendar, sheet, docgen, slides, diagram });
