import { readFile, writeFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { App } from "./.render/App.js";
const file = "dist/index.html";
const html = await readFile(file, "utf8");
const markup = renderToString(createElement(App));
await writeFile(
  file,
  html.replace(
    /<div id="root">.*?<\/div>/,
    () => '<div id="root">' + markup + "</div>",
  ),
);
