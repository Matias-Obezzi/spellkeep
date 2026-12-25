/** Looks for the towers and for the map. One more unlocks with every rebirth, in this order. */
export interface Land {
  grass: string[]
  tuft: string
  road: string
  edge: string
  leaf: string[]
  trunk: string
  shade: string
}
export interface Skin {
  name: string
  desc: string
  /** Shades go from dark to light. Null keeps the original colors. */
  towers: { stone: string[]; wood: string[]; metal: string[]; cloth: string[]; trim: string } | null
  land: Land | null
}
const DEFS = {
  classic: { name: 'Clásico', desc: 'Piedra, madera y campo abierto', towers: null, land: null },
  frost: {
    name: 'Escarcha', desc: 'Nieve en las almenas y pinos blancos',
    towers: { stone: ['#6f9fd0', '#a8d2f2', '#f0fbff'], wood: ['#2f4a78', '#4f74a8', '#86add6'], metal: ['#2b4470', '#5b83b8'], cloth: ['#1f6fb0', '#4fb4ee'], trim: '#d8f6ff' },
    land: { grass: ['#cfe6f5', '#7fa8d0'], tuft: '#ffffff', road: '#a9b9d8', edge: '#6d82ad', leaf: ['#4d7fae', '#a9d3ef', '#ffffff'], trunk: '#4a5478', shade: '#1b3463' },
  },
  blossom: {
    name: 'Cerezo', desc: 'Pétalos al viento y madera laqueada',
    towers: { stone: ['#c98fa8', '#f0c6d6', '#fff4f8'], wood: ['#6e1f35', '#a8324c', '#d95a6c'], metal: ['#3d2a45', '#6d5078'], cloth: ['#b8336a', '#ff7fae'], trim: '#ffd9a0' },
    land: { grass: ['#a9dd8f', '#58ad86'], tuft: '#ffc2dc', road: '#f6dcc4', edge: '#c08a86', leaf: ['#d14f8b', '#ff8cbc', '#ffd3e6'], trunk: '#6b3a48', shade: '#4a1f55' },
  },
  dunes: {
    name: 'Dunas', desc: 'Arenisca, cactus y turquesas',
    towers: { stone: ['#b8793c', '#e3b06a', '#ffe3a8'], wood: ['#5e2f1d', '#94512b', '#c98246'], metal: ['#14535c', '#2a8f95'], cloth: ['#0f7f86', '#2ed0c8'], trim: '#35e0d0' },
    land: { grass: ['#f2c572', '#d18a4a'], tuft: '#fbe0a0', road: '#b8683c', edge: '#7d3f2a', leaf: ['#2f7a4a', '#4fa85c', '#9cd46a'], trunk: '#6d4424', shade: '#5a2432' },
  },
  abyss: {
    name: 'Abismo', desc: 'Coral, perlas y burbujas',
    towers: { stone: ['#1f6f86', '#43a8b0', '#b4f2e6'], wood: ['#8f2f52', '#d8506a', '#ff9a86'], metal: ['#15324f', '#2f6488'], cloth: ['#e0567a', '#ff9ea0'], trim: '#fff0c8' },
    land: { grass: ['#23a0a6', '#0f4a80'], tuft: '#6fe6cf', road: '#e8d8a4', edge: '#7fa08c', leaf: ['#b8336a', '#ff6f7d', '#ffb58a'], trunk: '#5b2a5c', shade: '#04204a' },
  },
  ember: {
    name: 'Infernal', desc: 'Obsidiana, cuernos y brasas',
    towers: { stone: ['#1f1626', '#46324a', '#82596b'], wood: ['#2a1016', '#54202a', '#8a3434'], metal: ['#5a120f', '#b02c1c'], cloth: ['#8c1420', '#ff4a2e'], trim: '#ff9a2e' },
    land: { grass: ['#6d3a45', '#2c1729'], tuft: '#b5564a', road: '#d98a5a', edge: '#ff6a2a', leaf: ['#3a1a28', '#8c2430', '#ff7a35'], trunk: '#1d1019', shade: '#12060f' },
  },
  candy: {
    name: 'Dulce', desc: 'Galleta, caramelo y chispas de color',
    towers: { stone: ['#e08bb8', '#ffc4de', '#fff6e8'], wood: ['#5b2f24', '#8a4a34', '#c47a52'], metal: ['#7a4fd0', '#a98cf5'], cloth: ['#e23b7a', '#5fd9c0'], trim: '#ffe066' },
    land: { grass: ['#a8ecd0', '#6cc4e0'], tuft: '#ffffff', road: '#ffe2b8', edge: '#c9785a', leaf: ['#e0569c', '#ff94c8', '#fff0a8'], trunk: '#ffffff', shade: '#5a3a9a' },
  },
  neon: {
    name: 'Neón', desc: 'Una ciudad que nunca llegó a existir',
    towers: { stone: ['#2b2466', '#4a41a0', '#8f86f0'], wood: ['#2a1f70', '#4b3cc0', '#7f70ff'], metal: ['#0f3550', '#19c4e0'], cloth: ['#d01f9a', '#ff4fd0'], trim: '#38f2ff' },
    land: { grass: ['#241c58', '#120c34'], tuft: '#3f7fe0', road: '#453a94', edge: '#ff3fc0', leaf: ['#0f5f8a', '#18c0d8', '#a8fff4'], trunk: '#ff3fc0', shade: '#060318' },
  },
  eternal: {
    name: 'Eterno', desc: 'Mármol y oro sobre las nubes',
    towers: { stone: ['#d9a83a', '#ffe08a', '#fffbe6'], wood: ['#8a5a1c', '#c98f2e', '#f4c95a'], metal: ['#8a6a3a', '#d8b878'], cloth: ['#7a5ae0', '#c0a8ff'], trim: '#ffffff' },
    land: { grass: ['#fbe7c6', '#a9b8f0'], tuft: '#ffffff', road: '#fff6dc', edge: '#d8a84a', leaf: ['#c99434', '#ffd766', '#fffbe0'], trunk: '#c9b8e8', shade: '#4a3a8c' },
  },
} satisfies Record<string, Skin>

export type SkinId = keyof typeof DEFS
export const SKINS: Record<SkinId, Skin> = DEFS
/** Index = rebirths needed. */
export const SKIN_IDS = Object.keys(DEFS) as SkinId[]
