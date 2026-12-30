// Lets the bundler work out the colors that the stylesheet mixes, because Safari only mixes colors since version 16.2.
// It cannot do so while a color is a variable, so this PostCSS plugin writes the colors of :root in their place.
// The side of a button comes from its own face, so each rule that picks a face also gets the side of that face.
const NAME = /var\((--[\w-]+)\)/g;

export const mixedColors = () => ({
  postcssPlugin: 'mixed-colors',
  Once(sheet) {
    const colors = {};
    sheet.walkRules(':root', (rule) => rule.walkDecls(/^--/, ({ prop, value }) => { colors[prop] ??= value; }));
    const written = (text) => text.replace(NAME, (whole, name) => colors[name] ?? whole);
    let side;
    sheet.walkDecls('--side', (decl) => { if (decl.value.includes('color-mix(')) side = decl; });
    const recipe = side.value;
    sheet.walkDecls('--face', (face) => {
      const value = written(recipe.replace('var(--face)', face.value));
      if (face.parent === side.parent) side.value = value;
      else face.cloneAfter({ prop: '--side', value });
    });
    sheet.walkDecls((decl) => {
      if (decl.value.includes('color-mix(')) decl.value = decl.value.replace(/color-mix\((?:[^()]|\([^()]*\))*\)/g, written);
    });
  },
});
