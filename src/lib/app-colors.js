export const colorFamilies = {
    Blue: { Sky: '#65abe0', Azure: '#337cc4', Navy: '#344d85' },
    Green: { Mint: '#74bd9e', Meadow: '#5c995b', Forest: '#347457' },
    Purple: { Lilac: '#ac90d3', Violet: '#8861c0', Plum: '#704479' },
    Red: { Coral: '#ea887a', Scarlet: '#d3514f', Burgundy: '#893949' },
    Pink: { Blush: '#eba4bc', Rose: '#d66a98', Fuchsia: '#b24688' },
    Orange: { Apricot: '#efac77', Tangerine: '#e98439', Terracotta: '#b86242' },
    Yellow: { Butter: '#eddb78', Sunflower: '#e2bc3f', Ochre: '#b18b30' },
    Brown: { Sand: '#c49e7c', Caramel: '#a7754e', Cocoa: '#745444' },
};

export const appColors = Object.assign({}, ...Object.values(colorFamilies));
export const defaultAppColor = 'Forest';
