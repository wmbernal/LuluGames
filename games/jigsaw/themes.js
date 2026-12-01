import { LEVELS, THEMES } from "./data.js?v=2";
import { markSelectionLink, setupOrientationSuggestion } from "../../shared/js/orientation.js?v=1";
import { decorateSelectionTile } from "../../shared/js/selection.js?v=2";
import "../../shared/js/settings.js?v=2";

const choices = document.querySelector("#choices");
const title = document.querySelector("#selection-title");
const backButton = document.querySelector("#back-button");
const suggested = setupOrientationSuggestion({ selection: true });

function addChoiceIllustration(tile, source) {
  const image = document.createElement("img");
  image.src = source;
  image.alt = "";
  tile.querySelector(".selection-tile__icon").replaceChildren(image);
}

function showThemes(focus = false) {
  title.textContent = "Escolha um tema";
  backButton.hidden = true;
  choices.replaceChildren(...THEMES.map((theme, index) => {
    const button = document.createElement("button");
    button.type = "button";
    decorateSelectionTile(button, { ...theme, index });
    addChoiceIllustration(button, theme.iconImage);
    button.addEventListener("click", () => showLevels(theme));
    return button;
  }));
  if (focus) choices.querySelector("button").focus();
}

function showLevels(theme) {
  title.textContent = "Escolha um nível";
  backButton.hidden = false;
  choices.replaceChildren(...LEVELS.map((level, index) => {
    const link = document.createElement("a");
    link.href = `./index.html?theme=${encodeURIComponent(theme.id)}&level=${encodeURIComponent(level.id)}`;
    markSelectionLink(link, suggested);
    decorateSelectionTile(link, {
      ...level,
      count: `${level.columns * level.rows} peças`,
      index,
    });
    addChoiceIllustration(link, level.iconImage);
    link.querySelector(".selection-tile__title").textContent =
      `${level.label} · ${level.columns * level.rows} peças`;
    return link;
  }));
  choices.querySelector("a").focus();
}

backButton.addEventListener("click", () => showThemes(true));
showThemes();
