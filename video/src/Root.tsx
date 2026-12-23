import {Composition} from 'remotion';
import {Film} from './Film';
import {DURATION, FPS} from './timing';

export const Root: React.FC = () => (
  <>
    <Composition id="Landscape" component={Film} width={1920} height={1080} fps={FPS} durationInFrames={DURATION} />
    <Composition id="Portrait" component={Film} width={1080} height={1920} fps={FPS} durationInFrames={DURATION} />
  </>
);
