import { Geist, Geist_Mono, Instrument_Serif } from 'next/font/google';

export const geist = Geist({
  subsets: ['latin'],
  variable: '--font-marketing-sans',
  display: 'swap',
});

export const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-marketing-mono',
  display: 'swap',
});

export const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-marketing-serif',
  display: 'swap',
});

export const marketingFontVariables = `${geist.variable} ${geistMono.variable} ${instrumentSerif.variable}`;
