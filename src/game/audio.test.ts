import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCorrectVoice,
  formatMissionVoice,
  formatPromptVoice,
  formatWrongVoice,
  getSpokenWord,
  isAppleMobileDevice,
  MISSION_VOICE_TEXT,
  pickBestSpeechVoice,
  pickIndonesianVoice,
  resolveUtteranceConfig,
  VICTORY_VOICE_TEXT,
} from './audio';

test('getSpokenWord preserves glottal apostrophe as curly ’ for Sada’ and Kara’', () => {
  assert.equal(getSpokenWord("Sada'"), 'Sada’');
  assert.equal(getSpokenWord("Kara'"), 'Kara’');
  assert.equal(getSpokenWord('Tingau'), 'Tingau');
});

test('voice-over formatters match Kadazandusun voice-over scripts', () => {
  assert.equal(formatPromptVoice({ kadazan: 'Tingau' }), 'Ihumo’ Tingau');
  assert.equal(
    formatCorrectVoice({ kadazan: 'Tingau' }, { kadazan: 'Tasu' }),
    'Otopot! Iti Tingau. Dondoh ihumo’ Tasu',
  );
  assert.equal(formatCorrectVoice({ kadazan: "Sada'" }, null), 'Otopot! Iti Sada’');
  assert.equal(
    formatWrongVoice({ kadazan: 'Tasu' }, { kadazan: "Kara'" }),
    'Okon, iti Tasu. Ihumo’ Kara’',
  );
  assert.equal(VICTORY_VOICE_TEXT, 'Osonong kopio! Noihum nu ngawi tongotayam!');
  assert.equal(
    MISSION_VOICE_TEXT,
    'Ihumo’ hopod, tayam, id kinoyonon diti.',
  );
  assert.equal(formatMissionVoice(), MISSION_VOICE_TEXT);
  assert.equal(
    formatMissionVoice({ kadazan: "Sada'" }),
    'Ihumo’ hopod, tayam, id kinoyonon diti. Ihumo’ Sada’',
  );
});

test('pickIndonesianVoice prefers id-ID and id* voices over other locales', () => {
  const voices = [
    { lang: 'en-US', name: 'Google US English' },
    { lang: 'ms-MY', name: 'Malay Malaysia' },
    { lang: 'id-ID', name: 'Google Bahasa Indonesia' },
  ];
  assert.equal(pickIndonesianVoice(voices)?.lang, 'id-ID');

  const prefixOnly = [
    { lang: 'en-GB', name: 'British' },
    { lang: 'id', name: 'Indonesian' },
  ];
  assert.equal(pickIndonesianVoice(prefixOnly)?.lang, 'id');

  const iosUnderscore = [
    { lang: 'en_US', name: 'Samantha' },
    { lang: 'id_ID', name: 'Damayanti' },
  ];
  assert.equal(pickIndonesianVoice(iosUnderscore)?.lang, 'id_ID');

  assert.equal(pickIndonesianVoice([{ lang: 'en-US', name: 'English' }]), null);
});

test('pickBestSpeechVoice falls back from id-ID to ms-MY then default voice for iOS compatibility', () => {
  assert.equal(
    pickBestSpeechVoice([
      { lang: 'en-US', name: 'Samantha', default: true },
      { lang: 'ms-MY', name: 'Amira' },
    ])?.lang,
    'ms-MY',
  );
  assert.equal(
    pickBestSpeechVoice([
      { lang: 'en-GB', name: 'Daniel' },
      { lang: 'en-US', name: 'Samantha', default: true },
    ])?.name,
    'Samantha',
  );
});

test('resolveUtteranceConfig avoids uninstalled id-ID lock on iOS when voices list is empty', () => {
  assert.equal(isAppleMobileDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)'), true);
  assert.equal(isAppleMobileDevice('Mozilla/5.0 (Linux; Android 14)'), false);

  const iosEmpty = resolveUtteranceConfig([], true, 'en_US');
  assert.equal(iosEmpty.voice, null);
  assert.equal(iosEmpty.lang, 'en-US');

  const desktopEmpty = resolveUtteranceConfig([], false, 'en-US');
  assert.equal(desktopEmpty.voice, null);
  assert.equal(desktopEmpty.lang, 'id-ID');
});
