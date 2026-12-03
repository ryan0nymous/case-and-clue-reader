/**
 * Bookmark tab colours. These are the SAME saturated palette the line/ring marking
 * tools use (cross-out, underline, shape) — a reader flags a page the same colour they
 * mark a name. Single source of truth lives in mark-system so the two can't drift; the
 * palette is deliberately distinct from highlight's soft pastels.
 */
export { MARK_COLORS as BOOKMARK_COLORS } from '../mark-system/marksReducer.js';
