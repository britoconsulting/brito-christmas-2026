import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {clamp, smooth} from './gl/util';
import {FPS, T} from './timing';

const GOLD = 'linear-gradient(105deg,#e2aa48 0%,#fff3cc 24%,#f0c566 45%,#fffbe6 62%,#e6b04c 82%,#fff0c2 100%)';

/** One line of calligraphy, written left to right by a travelling spark. */
const Written: React.FC<{text: string; size: number; at: number; dur: number}> = ({text, size, at, dur}) => {
  const t = useCurrentFrame() / FPS;
  const k = clamp((t - at) / dur);
  const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const x = -8 + e * 122;
  const spark = smooth(0, 0.08, k) * (1 - smooth(0.9, 1, k));
  const y = 52 + 20 * Math.sin(e * text.length * 1.35);
  const mask = `linear-gradient(90deg,#000 ${x - 7}%,transparent ${x}%)`;
  return (
    <div style={{position: 'relative', display: 'inline-block', whiteSpace: 'nowrap', lineHeight: 1.24, fontSize: size}}>
      <div style={{filter: `drop-shadow(0 ${size * 0.02}px ${size * 0.05}px rgba(0,0,0,.75)) drop-shadow(0 0 ${size * 0.16}px rgba(255,176,66,${0.32 + 0.25 * spark}))`}}>
        <div
          style={{
            fontFamily: '"Great Vibes"',
            padding: '0.06em 0.22em',
            backgroundImage: GOLD,
            backgroundSize: '220% 100%',
            backgroundPosition: `${100 - ((t - at) * 14) % 200}% 0`,
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
            WebkitMaskImage: k >= 1 ? undefined : mask,
            maskImage: k >= 1 ? undefined : mask,
          }}
        >
          {text}
        </div>
      </div>
      {spark > 0 &&
        Array.from({length: 9}, (_, i) => {
          const lag = i * 1.5;
          const s = size * (i === 0 ? 0.85 : 0.16 * (1 - i / 11));
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: `${x - 4 - lag}%`,
                top: `${y + (i ? Math.sin(i * 9.1 + t * 13) * 18 + i * 2.5 : 0)}%`,
                width: s,
                height: s,
                transform: 'translate(-50%,-50%)',
                borderRadius: '50%',
                background: 'radial-gradient(circle,#fff 0%,rgba(255,222,150,.85) 12%,rgba(255,176,66,.28) 34%,transparent 68%)',
                mixBlendMode: 'screen',
                opacity: spark * (1 - i / 12),
              }}
            />
          );
        })}
    </div>
  );
};

const useFade = (a: number, b: number, c: number, d: number) => {
  const t = useCurrentFrame() / FPS;
  return smooth(a, b, t) * (1 - smooth(c, d, t));
};

export const Message: React.FC = () => {
  const {width, height} = useVideoConfig();
  const portrait = height > width;
  const o = useFade(T.message, T.message + 0.6, T.finale - 0.5, T.finale);
  const lines = ['Wishing you a Christmas', 'full of warmth, laughter', 'and good company,', 'and a bright, happy', 'New Year ahead.'];
  const at = [0.2, 1.35, 2.5, 3.65, 4.7];
  return (
    <AbsoluteFill style={{opacity: o}}>
      <AbsoluteFill
        style={{
          background: portrait
            ? 'linear-gradient(180deg,rgba(2,7,18,.82) 0%,rgba(2,7,18,.62) 34%,transparent 52%)'
            : 'linear-gradient(90deg,rgba(2,7,18,.84) 0%,rgba(2,7,18,.62) 40%,transparent 62%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          ...(portrait ? {top: height * 0.085, left: 0, right: 0, alignItems: 'center'} : {left: 96, top: 0, bottom: 0, justifyContent: 'center', alignItems: 'flex-start'}),
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {lines.map((l, i) => (
          <Written key={l} text={l} size={portrait ? 106 : 116} at={T.message + at[i]} dur={1.15} />
        ))}
      </div>
    </AbsoluteFill>
  );
};

export const FinaleTitles: React.FC = () => {
  const {width, height} = useVideoConfig();
  const t = useCurrentFrame() / FPS;
  const portrait = height > width;
  const s = T.finale;
  const rise = (at: number) => ({opacity: smooth(at, at + 0.9, t), transform: `translateY(${(1 - smooth(at, at + 1.1, t)) * 26}px)`, letterSpacing: `${0.3 - 0.08 * smooth(at, at + 1.6, t)}em`});
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{opacity: smooth(s + 0.6, s + 2, t), background: 'linear-gradient(180deg,rgba(3,6,22,.42) 0%,rgba(3,6,22,.24) 36%,transparent 50%,transparent 76%,rgba(2,5,16,.5) 96%)'}} />
      <div style={{position: 'absolute', left: 0, right: 0, top: portrait ? height * 0.105 : 36, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
        <Written text="Merry Christmas" size={portrait ? 160 : 196} at={s + 1.0} dur={1.5} />
        {portrait ? (
          <div style={{marginTop: -4, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
            <Written text="everyone, with lots of love" size={100} at={s + 2.5} dur={1.5} />
            <Written text="from Barcelona, Spain" size={100} at={s + 3.9} dur={1.4} />
          </div>
        ) : (
          <div style={{marginTop: -40}}>
            <Written text="everyone, with lots of love from Barcelona, Spain" size={92} at={s + 2.5} dur={2.8} />
          </div>
        )}
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: portrait ? height * 0.05 : 24, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'}}>
        {portrait ? (
          <>
            <Written text="Nathan, Liana," size={104} at={s + 6.2} dur={1.1} />
            <Written text="Reena and Neehal" size={104} at={s + 7.1} dur={1.2} />
          </>
        ) : (
          <Written text="Nathan, Liana, Reena and Neehal" size={92} at={s + 6.2} dur={2.1} />
        )}
        <div style={{fontFamily: 'Montserrat', fontWeight: 600, fontSize: portrait ? 27 : 25, color: '#fff1cf', textTransform: 'uppercase', marginTop: portrait ? 26 : 8, textShadow: '0 2px 10px #000, 0 0 22px rgba(0,0,0,.8)', lineHeight: 1.8, ...rise(s + 8.9)}}>
          Feliz Navidad · Bon Nadal
        </div>
      </div>
    </AbsoluteFill>
  );
};
