import type { ReactNode } from 'react'
import type { Emotion, SpeakerId } from '../data/narrative.ts'

interface Face { browY: number; browTilt: number; eye: number; smile: number; bags?: boolean; happy?: boolean }
const FACES: Record<Emotion, Face> = {
  neutral: { browY: 0, browTilt: 0, eye: 1, smile: 1 },
  alert: { browY: -6, browTilt: -4, eye: 1.3, smile: -2 },
  serious: { browY: 4, browTilt: 7, eye: 0.78, smile: -3 },
  euphoric: { browY: -5, browTilt: -3, eye: 1, smile: 9, happy: true },
  tired: { browY: 1, browTilt: -7, eye: 0.5, smile: -1, bags: true },
}
interface Look { bg: [string, string]; skin: string; shade: string; brow: string; iris: string; lip: string; jaw: number; back: ReactNode; body: ReactNode; front: ReactNode }

const LOOKS: Record<SpeakerId, Look> = {
  captain_mara: {
    bg: ['#8a4b32', '#3b1f1a'], skin: '#d99a6c', shade: '#b97849', brow: '#2a1712', iris: '#4a6b3a', lip: '#a14b3f', jaw: 40,
    back: <path d="M56 88c-6-52 24-70 46-70s52 16 44 72c-2 22-4 34-12 44H68c-8-10-10-28-12-46z" fill="#2f1a14" />,
    body: (
      <>
        <path d="M20 220c0-44 30-62 80-62s80 18 80 62z" fill="#9b2c25" />
        <path d="M70 160l30 26 30-26 14 60H56z" fill="#7d8594" />
        <path d="M100 186v34M78 176l-6 44M122 176l6 44" stroke="#565d6b" strokeWidth="3" />
        <path d="M18 206c-2-32 18-44 44-42l-6 40zM182 206c2-32-18-44-44-42l6 40z" fill="#a9b0bd" />
        <path d="M24 194c4-14 14-20 32-20M176 194c-4-14-14-20-32-20" stroke="#6b7280" strokeWidth="3" fill="none" />
      </>
    ),
    front: (
      <>
        <path d="M58 86c2-36 22-52 44-52 24 0 42 16 42 50-10-10-14-24-18-32-16 12-46 12-58 8-2 10-6 20-10 26z" fill="#43261c" />
        <path d="M72 58c18 6 40 4 54-6" stroke="#6b3d2b" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M132 78l8 22" stroke="#f0bd96" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="146" cy="104" r="4" fill="#ffd76a" />
      </>
    ),
  },
  alchemist_bram: {
    bg: ['#6f6033', '#2c2718'], skin: '#e0a883', shade: '#c08058', brow: '#8a4a26', iris: '#5b4a2f', lip: '#9c5444', jaw: 46,
    back: <path d="M50 96c-2-46 22-66 50-66s54 20 50 66c-2 12-6 18-10 22H60c-6-6-9-12-10-22z" fill="#8a4a26" />,
    body: (
      <>
        <path d="M10 220c0-48 34-64 90-64s90 16 90 64z" fill="#c8b48a" />
        <path d="M62 164h76l12 56H50z" fill="#6b4424" />
        <path d="M62 164l-8-8M138 164l8-8" stroke="#6b4424" strokeWidth="12" />
        <circle cx="66" cy="172" r="5" fill="#d9a441" />
        <circle cx="134" cy="172" r="5" fill="#d9a441" />
        <path d="M84 196h32v24H84z" fill="#543419" />
        <path d="M92 188h6v14h-6zM104 184h6v18h-6z" fill="#8fd8ff" />
      </>
    ),
    front: (
      <>
        <path d="M54 112c4 46 24 66 46 66s42-20 46-66c-6 12-14 16-22 14-8-4-16-6-24-6s-16 2-24 6c-8 2-16-2-22-14z" fill="#a85a2c" />
        <path d="M76 124c8-10 18-8 24-3 6-5 16-7 24 3-8 6-16 6-24 3-8 3-16 3-24-3z" fill="#c4703a" />
        <path d="M70 148c6 12 12 18 16 20M130 148c-6 12-12 18-16 20M100 152v24" stroke="#7d3f1c" strokeWidth="2.5" fill="none" />
        <path d="M50 58h100" stroke="#3f2a18" strokeWidth="9" />
        {[78, 122].map((x) => (
          <g key={x}>
            <circle cx={x} cy="56" r="17" fill="#c9973f" />
            <circle cx={x} cy="56" r="11.5" fill="#1f3a40" />
            <path d={`M${x - 7} 52q5-6 10-5`} stroke="#bdeef5" strokeWidth="3" fill="none" strokeLinecap="round" />
          </g>
        ))}
        <path d="M60 100l14 5M130 92l10 7" stroke="#3a2a20" strokeWidth="5" strokeLinecap="round" opacity=".35" />
      </>
    ),
  },
  archmage_lyra: {
    bg: ['#4a3a8c', '#17112f'], skin: '#8d5a3f', shade: '#6f422c', brow: '#d8d4ea', iris: '#b06be8', lip: '#6d2f3a', jaw: 37,
    back: (
      <>
        <path d="M34 200C22 90 50 18 100 18s78 72 66 182z" fill="#2c2364" />
        <path d="M52 206c-8-60-6-140 48-150 54 10 56 90 48 150z" fill="#dcd8ee" />
      </>
    ),
    body: (
      <>
        <path d="M22 220c2-46 30-60 78-60s76 14 78 60z" fill="#3b2f86" />
        <path d="M76 162l24 38 24-38 10 58H66z" fill="#211a52" />
        <path d="M76 162l24 38 24-38" stroke="#ffd76a" strokeWidth="3" fill="none" />
        <path d="M100 192l7 11-7 11-7-11z" fill="#d48bff" />
      </>
    ),
    front: (
      <>
        <path d="M58 104c-4-38 14-62 42-64 28 2 46 26 42 64-8-14-12-34-20-46-8 8-14 10-22 10s-14-2-22-10c-8 12-12 32-20 46z" fill="#efecfa" />
        <path d="M62 72c22-14 54-14 76 0" stroke="#ffd76a" strokeWidth="3.5" fill="none" />
        <path d="M100 52l7 10-7 11-7-11z" fill="#e2b0ff" />
        <path d="M34 200C24 92 50 18 100 18s76 74 66 182c-4-80-20-150-66-152-46 2-62 72-66 152z" fill="#3b2f86" />
        <path d="M46 150C44 80 66 44 100 42s56 38 54 108" stroke="#7f6fe0" strokeWidth="2.5" fill="none" />
        <path d="M78 118l3 5M122 118l-3 5" stroke="#e2b0ff" strokeWidth="3" strokeLinecap="round" />
      </>
    ),
  },
  chronicler_tomas: {
    bg: ['#3f6b5c', '#182a26'], skin: '#eec39c', shade: '#d09d72', brow: '#5a3a20', iris: '#5a3f28', lip: '#b56a58', jaw: 36,
    back: <path d="M54 92C46 46 70 26 100 26s56 20 46 66l-8 20H62z" fill="#5a3a20" />,
    body: (
      <>
        <path d="M26 220c2-42 30-56 74-56s72 14 74 56z" fill="#2f5d50" />
        <path d="M78 160l22 22 22-22 8 12-30 28-30-28z" fill="#f4ead2" />
        <path d="M100 200v20" stroke="#ffd76a" strokeWidth="3" strokeDasharray="4 6" />
        <path d="M132 196h30v24h-30z" fill="#8f3f2c" />
        <path d="M137 201h20M137 207h16" stroke="#f4ead2" strokeWidth="2" />
      </>
    ),
    front: (
      <>
        <g fill="#7a5230">
          {[[62, 66, 13], [74, 50, 14], [92, 42, 15], [112, 43, 15], [129, 54, 14], [139, 70, 12], [58, 82, 9], [143, 84, 8]].map(([x, y, r]) => (
            <circle key={x} cx={x} cy={y} r={r} />
          ))}
        </g>
        <g fill="none" stroke="#2d2a26" strokeWidth="3">
          <circle cx="80" cy="96" r="15" />
          <circle cx="120" cy="96" r="15" />
          <path d="M95 94q5-4 10 0" />
        </g>
        <path d="M138 92c14-16 24-40 26-62-14 10-26 34-30 58z" fill="#f4ead2" />
        <path d="M136 94c8-18 16-36 26-58" stroke="#a89676" strokeWidth="1.8" fill="none" />
      </>
    ),
  },
}

/** Visual-novel bust. The mouth follows the `--mouth` (0..1) CSS variable set by the dialogue box. */
export function Portrait({ who, emotion, className }: { who: SpeakerId; emotion: Emotion; className?: string }) {
  const k = LOOKS[who]
  const f = FACES[emotion]
  const id = `bg-${who}`
  const eye = (x: number, side: 1 | -1) => (
    <g key={x}>
      {f.happy ? (
        <path d={`M${x - 9} 99q9-11 18 0`} stroke={k.brow} strokeWidth="4" fill="none" strokeLinecap="round" />
      ) : (
        <>
          <ellipse cx={x} cy="97" rx="9" ry={6.2 * f.eye} fill="#fffaf0" />
          <circle cx={x} cy="97" r={Math.min(5, 5.6 * f.eye)} fill={k.iris} />
          <circle cx={x} cy="97" r={Math.min(2.6, 3 * f.eye)} fill="#140d0a" />
          <circle cx={x + 1.8} cy={95.2} r="1.4" fill="#fff" />
          <path d={`M${x - 10} ${97 - 5.6 * f.eye}q10 ${-4 * f.eye} 20 0`} stroke="#241612" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        </>
      )}
      {f.bags && <path d={`M${x - 7} 106q7 4 14 0`} stroke={k.shade} strokeWidth="2.5" fill="none" />}
      <path
        d={`M${x - 11 * side} ${84 + f.browY + f.browTilt * 0.7}q${11 * side} ${-6 - Math.abs(f.browTilt) * 0.2} ${22 * side} ${-f.browTilt * 0.9 + 2}`}
        stroke={k.brow} strokeWidth="5" fill="none" strokeLinecap="round"
      />
    </g>
  )
  return (
    <svg viewBox="0 0 200 220" className={className} aria-hidden="true" preserveAspectRatio="xMidYMax slice">
      <defs>
        <radialGradient id={id} cx="50%" cy="35%" r="80%">
          <stop offset="0" stopColor={k.bg[0]} />
          <stop offset="1" stopColor={k.bg[1]} />
        </radialGradient>
      </defs>
      <rect width="200" height="220" fill={`url(#${id})`} />
      {k.back}
      <path d="M84 130h32v32q-16 14-32 0z" fill={k.shade} />
      {k.body}
      <path d={`M58 86c0-34 18-46 42-46s42 12 42 46c0 30-${50 - k.jaw} 60-42 60S58 116 58 86z`} fill={k.skin} />
      <path d="M102 98q7 14 1 18-4 2-8 0" stroke={k.shade} strokeWidth="3" fill="none" strokeLinecap="round" />
      {k.front}
      {/* The outer brow end sits at 11*side from the eye, so both sides mirror. */}
      {eye(80, -1)}
      {eye(120, 1)}
      <path d={`M88 ${128 - f.smile * 0.35}q12 ${f.smile} 24 0`} stroke={k.lip} strokeWidth="4" fill="none" strokeLinecap="round" />
      <g style={{ transform: 'scaleY(var(--mouth, 0))', transformOrigin: '100px 128px' }}>
        <ellipse cx="100" cy="129" rx="10" ry="10" fill="#3a1218" />
        <ellipse cx="100" cy="135" rx="6" ry="3.5" fill={k.lip} />
      </g>
    </svg>
  )
}
