import {useEffect, useLayoutEffect, useRef} from 'react';
import {useVideoConfig} from 'remotion';
import {createRunner, type MakeWorld} from './runner';

/** Internal render scale: the 3D layer renders below output size, text stays full resolution. */
const SCALE = 0.75;

export const GlCanvas: React.FC<{make: MakeWorld; t: number}> = ({make, t}) => {
  const {width, height} = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const runner = useRef<ReturnType<typeof createRunner> | null>(null);
  useLayoutEffect(() => {
    if (!runner.current && ref.current) {
      runner.current = createRunner(ref.current, make, Math.round(width * SCALE), Math.round(height * SCALE));
    }
    runner.current?.render(t);
  }, [t, make, width, height]);
  useEffect(
    () => () => {
      runner.current?.dispose();
      runner.current = null;
    },
    [],
  );
  return <canvas ref={ref} style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />;
};
