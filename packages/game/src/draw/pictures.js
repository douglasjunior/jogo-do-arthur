// Reads the pictures of the models (KTX2). A kart has seven, and sending them to the graphics chip together froze the menu on a tablet.
// So the reader of the engine only unpacks them here, in its workers, and they go to the chip one per frame.
import * as pc from 'playcanvas';

const KIND = 'ktx2';
const line = [];
function sendNext() {
  line[0]();
  line.shift();
  if (line.length) requestAnimationFrame(sendNext);
}
function send(picture) {
  if (line.push(picture) === 1) requestAnimationFrame(sendNext);
}

export function readPictures(handler) {
  const reader = handler.parsers.findLast((parser) => parser.canParse({ ext: KIND }));
  handler.addParser({
    canParse: ({ ext }) => ext === KIND,
    load: (url, done, asset) => reader.load(url, (error, data) => send(() => done(error, data)), asset),
    // A texture made with its content goes to the chip at once. The reader of the engine would send it again.
    open: (url, { width, height, format, levels }, device, options) => new pc.Texture(device, { name: url, width, height, format, levels, mipmaps: levels.length > 1, ...options }),
  });
}
