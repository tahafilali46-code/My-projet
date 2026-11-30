import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

export const C = {
  bg: '#08091A',
  spot: '#4650A0',
  floor: '#282D50',
  teal: '#3DD6C4',
  white: '#EEF0F8',
  grey: '#828CAF',
  red: '#F05A5A',
  gold: '#FFD166',
  card: 'rgba(16,19,38,0.92)',
  cardBorder: '#505A8C',
  ghost: '#5F6996',
};

export const FONT = 'Inter';

loadFont({family: FONT, url: staticFile('fonts/Inter.woff2'), weight: '100 900', style: 'normal'});
loadFont({family: FONT, url: staticFile('fonts/Inter-Italic.woff2'), weight: '100 900', style: 'italic'});
