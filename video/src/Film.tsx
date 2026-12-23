import {AbsoluteFill, Html5Audio, staticFile, useCurrentFrame} from 'remotion';
import {useFonts} from './fonts';
import {GlCanvas} from './gl/GlCanvas';
import {makeArrival} from './gl/arrival';
import {makeEnvelope} from './gl/envelope';
import {makeFinale} from './gl/finale';
import {makeTree} from './gl/tree';
import {smooth} from './gl/util';
import {FinaleTitles, Message} from './Titles';
import {FPS, T} from './timing';

const X = 0.45; // half-length of the dissolve into the finale

export const Film: React.FC = () => {
  const ready = useFonts();
  const t = useCurrentFrame() / FPS;
  if (!ready) return null;
  // Light carries each cut: out of the envelope, then out of the star over the village
  const flash = Math.max(smooth(T.village - 0.45, T.village - 0.02, t) * (1 - smooth(T.village, T.village + 1.0, t)), smooth(T.tree - 0.4, T.tree - 0.02, t) * (1 - smooth(T.tree, T.tree + 0.75, t)));
  return (
    <AbsoluteFill style={{background: '#02050d'}}>
      <Html5Audio src={staticFile('score.wav')} />
      {t < T.village && <GlCanvas make={makeEnvelope} t={t} />}
      {t >= T.village && t < T.tree && <GlCanvas make={makeArrival} t={t - T.village + 0.35} />}
      {t >= T.tree && t < T.finale + X && <GlCanvas make={makeTree} t={t - T.tree} />}
      {t >= T.finale - X && (
        <AbsoluteFill style={{opacity: smooth(T.finale - X, T.finale + X, t)}}>
          <GlCanvas make={makeFinale} t={t - T.finale} />
        </AbsoluteFill>
      )}
      {t >= T.message && t < T.finale && <Message />}
      {t >= T.finale + 0.5 && <FinaleTitles />}
      {flash > 0 && <AbsoluteFill style={{opacity: flash, background: 'radial-gradient(circle at 50% 46%,#fffdf6 0%,#fff0cf 45%,#f6cf8c 100%)'}} />}
    </AbsoluteFill>
  );
};
