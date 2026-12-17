import {validHex} from './creative.js';
export const MAX_EXTRA_COLOURS=6;
export const paletteRoleLabel=role=>role==='primary'?'Primary color':role==='secondary'?'Secondary color':role==='tertiary'?'Tertiary color':'Additional color';
export function additionalPaletteColours(palette){
 return Array.isArray(palette?.additional)?palette.additional.slice(0,MAX_EXTRA_COLOURS).filter(hex=>typeof hex==='string'&&validHex(hex)).map(hex=>hex.toUpperCase()):[];
}
export function paletteInputValid(palette){
 if(!palette)return true;
 return ['primary','secondary'].every(key=>!palette[key]||typeof palette[key]==='string'&&validHex(palette[key]))&&
 (palette.additional==null||Array.isArray(palette.additional)&&palette.additional.length<=MAX_EXTRA_COLOURS&&palette.additional.every(hex=>typeof hex==='string'&&validHex(hex)));
}
