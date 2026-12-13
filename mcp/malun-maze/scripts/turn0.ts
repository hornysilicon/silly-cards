/** Prints the card's turn-0 first_mes map block (state + HTML grid). */
import { renderHtml, renderState } from "../src/render.js";

const seen = new Set(["5,5"]);
console.log(renderState(5, 5, seen, 9, 5));
console.log(renderHtml(5, 5, seen));
