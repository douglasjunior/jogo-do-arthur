// A worker that draws the samples of the instruments. One of the piano takes longer than several frames, which would freeze the screen.
import { INSTRUMENTS } from './instruments.js';

onmessage = ({ data: { name, key } }) => {
  const { data, loop } = INSTRUMENTS[name].make(key);
  postMessage({ name, key, data, loop }, [data.buffer]);
};
