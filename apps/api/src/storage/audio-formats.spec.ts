import {
  getExtension,
  isAllowedExtension,
} from './audio-formats';

describe('audio-formats', () => {
  it('extracts lowercase extensions', () => {
    expect(getExtension('Song.MP3')).toBe('mp3');
    expect(getExtension('verse.final.wav')).toBe('wav');
  });

  it('accepts allowed formats only', () => {
    expect(isAllowedExtension('flac')).toBe(true);
    expect(isAllowedExtension('exe')).toBe(false);
  });
});
