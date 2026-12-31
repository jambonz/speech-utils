const test = require('tape').test;
const awsCredentials = require('./aws-credentials');
const config = require('config');
const opts = config.get('redis');
const fs = require('fs');
const {makeSynthKey} = require('../lib/utils');
const logger = require('pino')();
const bent = require('bent');
const getJSON = bent('json');

process.on('unhandledRejection', (reason, p) => {
  console.log('Unhandled Rejection at: Promise', p, 'reason:', reason);
});

const stats = {
  increment: () => {
  },
  histogram: () => {
  },
};

test('Google speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, addFileToCache, client} = fn(opts, logger);

  if (!process.env.GCP_FILE && !process.env.GCP_JSON_KEY) {
    t.pass('skipping google speech synth tests since neither GCP_FILE nor GCP_JSON_KEY provided');
    return t.end();
  }
  try {
    const str = process.env.GCP_JSON_KEY || fs.readFileSync(process.env.GCP_FILE);
    const creds = JSON.parse(str);
    let opts = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-GB',
      gender: 'FEMALE',
      text: 'This is a test.  This is only a test',
      salt: 'foo.bar',
      renderForCaching: true,
    });
    t.ok(!opts.servedFromCache, `successfully synthesized google audio to ${opts.filePath}`);

    opts = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-GB',
      gender: 'FEMALE',
      text: 'This is a test.  This is only a test',
      renderForCaching: true,
    });
    t.ok(opts.servedFromCache, `successfully retrieved cached google audio from ${opts.filePath}`);

    const success = await addFileToCache(opts.filePath, {
      vendor: 'google',
      language: 'en-GB',
      gender: 'FEMALE',
      text: 'This is a test.  This is only a test'
    });
    t.ok(success, `successfully added ${opts.filePath} to cache`);

    opts = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      disableTtsCache: true,
      language: 'en-GB',
      gender: 'FEMALE',
      text: 'This is a test.  This is only a test',
      renderForCaching: true,
    });
    t.ok(!opts.servedFromCache, `successfully synthesized google audio regardless of current cache to ${opts.filePath}`);
  } catch (err) {
    console.error(err);
    t.end(err);
  }
  client.quit();
});

test('Google speech Custom voice synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.GCP_CUSTOM_VOICE_FILE &&
    !process.env.GCP_CUSTOM_VOICE_JSON_KEY ||
    !process.env.GCP_CUSTOM_VOICE_MODEL) {
    t.pass(`skipping google speech synth tests since neither 
GCP_CUSTOM_VOICE_FILE nor GCP_CUSTOM_VOICE_JSON_KEY provided, GCP_CUSTOM_VOICE_MODEL is not provided`);
    return t.end();
  }
  try {
    const str = process.env.GCP_CUSTOM_VOICE_JSON_KEY || fs.readFileSync(process.env.GCP_CUSTOM_VOICE_FILE);
    const creds = JSON.parse(str);
    const opts = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-AU',
      text: 'This is a test.  This is only a test',
      voice: {
        reportedUsage: 'REALTIME',
        model: process.env.GCP_CUSTOM_VOICE_MODEL
      },
      renderForCaching: true,
    });
    t.ok(!opts.servedFromCache, `successfully synthesized google custom voice audio to ${opts.filePath}`);
  } catch (err) {
    console.error(err);
    t.end(err);
  }
  client.quit();
});

test('Google speech voice cloning synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.GCP_CUSTOM_VOICE_FILE &&
    !process.env.GCP_CUSTOM_VOICE_JSON_KEY ||
    !process.env.GCP_VOICE_CLONING_FILE &&
    !process.env.GCP_VOICE_CLONING_JSON_KEY) {
    t.pass(`skipping google speech synth tests since neither
GCP_CUSTOM_VOICE_FILE nor GCP_CUSTOM_VOICE_JSON_KEY provided,
GCP_VOICE_CLONING_FILE nor GCP_VOICE_CLONING_JSON_KEY is not provided`);
    return t.end();
  }
  try {
    const googleKey = process.env.GCP_CUSTOM_VOICE_JSON_KEY ||
      fs.readFileSync(process.env.GCP_CUSTOM_VOICE_FILE);
    const voice_cloning_key = process.env.GCP_VOICE_CLONING_JSON_KEY ||
      fs.readFileSync(process.env.GCP_VOICE_CLONING_FILE).toString();
    const creds = JSON.parse(googleKey);
    const opts = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
          project_id: creds.project_id
        },
      },
      language: 'en-US',
      text: 'This is a test. This is only a test. This is a test. This is only a test. This is a test. This is only a test',
      voice: {
        voice_cloning_key
      },
      renderForCaching: true,
    });
    t.ok(!opts.servedFromCache, `successfully synthesized google voice cloning audio to ${opts.filePath}`);
  } catch (err) {
    console.error(err);
    t.end(err);
  }
  client.quit();
});

test('Google Gemini TTS synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.GCP_FILE && !process.env.GCP_JSON_KEY) {
    t.pass('skipping Google Gemini TTS synth tests since neither GCP_FILE nor GCP_JSON_KEY provided');
    return t.end();
  }
  try {
    const str = process.env.GCP_JSON_KEY || fs.readFileSync(process.env.GCP_FILE);
    const creds = JSON.parse(str);
    const geminiModel = process.env.GCP_GEMINI_TTS_MODEL || 'gemini-2.5-flash-tts';

    // Test Gemini TTS with model and instructions (both required for Gemini)
    let result = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-US',
      voice: 'Kore',
      model: geminiModel,
      text: 'Hello, this is a test of Google Gemini text to speech.',
      instructions: 'Speak clearly and naturally.',
      renderForCaching: true,
    });
    t.ok(!result.servedFromCache, `successfully synthesized Google Gemini TTS audio to ${result.filePath}`);
    t.ok(result.filePath.endsWith('.mp3'), 'Gemini TTS audio file has correct extension');

    // Test Gemini TTS with different voice and instructions
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-US',
      voice: 'Charon',
      model: geminiModel,
      text: 'Welcome to our service. How can I help you today?',
      instructions: 'Speak in a warm, friendly and professional tone.',
      renderForCaching: true,
    });
    t.ok(!result.servedFromCache, `successfully synthesized Gemini TTS with instructions to ${result.filePath}`);

    // Test cache retrieval
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-US',
      voice: 'Kore',
      model: geminiModel,
      text: 'Hello, this is a test of Google Gemini text to speech.',
      instructions: 'Speak clearly and naturally.',
      renderForCaching: true,
    });
    t.ok(result.servedFromCache, `successfully retrieved Gemini TTS audio from cache ${result.filePath}`);

    // Test SSML stripping (Gemini doesn't support SSML)
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-US',
      voice: 'Leda',
      model: geminiModel,
      text: '<speak>This SSML should be stripped for Gemini TTS.</speak>',
      instructions: 'Speak naturally.',
      disableTtsCache: true,
      renderForCaching: true,
    });
    t.ok(!result.servedFromCache, `successfully synthesized Gemini TTS with SSML stripped to ${result.filePath}`);

  } catch (err) {
    console.error(err);
    t.end(err);
  }
  client.quit();
});

test('Google Gemini 3.8 TTS (Vertex) synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  for (const renderForCaching of [true, false]) {
    for (const location of ['attacker.example/x?', 'x@attacker.example/', 'us,model_name=x']) {
      try {
        await synthAudio(stats, {
          vendor: 'google', credentials: {credentials: {project_id: 'p'}}, language: 'en-US', voice: 'Kore',
          text: 'hi', model: 'gemini-3.8-flash-tts', options: {location}, renderForCaching, disableTtsCache: true,
        });
        t.fail(`location ${location} accepted`);
      } catch (err) {
        t.ok(/invalid location/.test(err.message),
          `location ${location} rejected (renderForCaching=${renderForCaching})`);
      }
    }
  }

  if (!process.env.GCP_FILE && !process.env.GCP_JSON_KEY) {
    t.pass('skipping Google Gemini Vertex TTS synth tests since neither GCP_FILE nor GCP_JSON_KEY provided');
    return t.end();
  }
  const creds = JSON.parse(process.env.GCP_JSON_KEY || fs.readFileSync(process.env.GCP_FILE));
  const base = {
    vendor: 'google',
    credentials: {credentials: creds},
    language: 'en-US',
    voice: 'Kore',
    text: 'Hello, this is a test of Gemini three point eight text to speech.',
    renderForCaching: true,
    disableTtsCache: true,
  };
  try {
    for (const [model, location] of [['gemini-3.8-flash-tts', undefined], ['gemini-3.8-flash-lite-tts', 'us']]) {
      const result = await synthAudio(stats, {
        ...base, model, instructions: 'Speak in a friendly tone.',
        ...(location && {options: {location}}),
      });
      t.ok(result.filePath.endsWith('.wav'), `${model} (${location || 'global'}) synthesized ${result.filePath}`);
      const wav = fs.readFileSync(result.filePath);
      t.ok(wav.toString('ascii', 0, 4) === 'RIFF' && wav.readUInt32LE(24) === 24000 && wav.length > 20000,
        `${model} returned a 24 kHz wav of ${wav.length} bytes`);
    }
    try {
      await synthAudio(stats, {...base, model: 'gemini-3.8-no-such-tts'});
      t.fail('invalid vertex model should fail');
    } catch (err) {
      t.ok(/google vertex 404/.test(err.message), `invalid vertex model rejected: ${err.message}`);
    }
    const streaming = await synthAudio(stats, {
      ...base, model: 'gemini-3.8-flash-tts', renderForCaching: false, options: {location: 'us'},
    });
    t.ok(/api_mode=gemini,model_name=gemini-3.8-flash-tts,location=us/.test(streaming.filePath),
      'streaming say params carry model and location');
    t.end();
  } catch (err) {
    console.error(err);
    t.end(err);
  }
  client.quit();
});

test('Google TTS streaming tests (!JAMBONES_DISABLE_TTS_STREAMING)', async(t) => {
  // Ensure streaming is enabled (default behavior)
  delete process.env.JAMBONES_DISABLE_TTS_STREAMING;

  // Clear require cache to reload config with new env var
  delete require.cache[require.resolve('../lib/config')];
  delete require.cache[require.resolve('../lib/synth-audio')];
  delete require.cache[require.resolve('..')];

  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.GCP_FILE && !process.env.GCP_JSON_KEY) {
    t.pass('skipping Google TTS streaming tests since neither GCP_FILE nor GCP_JSON_KEY provided');
    return t.end();
  }

  try {
    const str = process.env.GCP_JSON_KEY || fs.readFileSync(process.env.GCP_FILE);
    const creds = JSON.parse(str);
    const geminiModel = process.env.GCP_GEMINI_TTS_MODEL || 'gemini-2.5-flash-tts';

    // Test 1: Standard voice streaming (use_live_api=0)
    let result = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-US',
      voice: 'en-US-Wavenet-D',
      gender: 'MALE',
      text: 'This is a test of standard voice streaming.',
      disableTtsCache: true
    });
    t.ok(result.filePath.startsWith('say:'), 'Standard voice returns streaming say: path');
    t.ok(result.filePath.includes('vendor=google'), 'Standard voice streaming path contains vendor=google');
    t.ok(result.filePath.includes('api_mode=tts'), 'Standard voice uses api_mode=tts');
    t.ok(result.filePath.includes('voice=en-US-Wavenet-D'), 'Standard voice streaming path contains voice');
    // Verify credentials are base64 encoded (no raw JSON braces that would break FreeSWitch parsing)
    t.ok(result.filePath.includes('credentials='), 'Standard voice streaming path contains credentials');
    t.ok(!result.filePath.includes('credentials={'), 'Credentials are not raw JSON (base64 encoded)');

    // Test 2: HD voice streaming (api_mode=live)
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-US',
      voice: 'en-US-Chirp3-HD-Charon',
      text: 'This is a test of HD voice streaming.',
      disableTtsCache: true
    });
    t.ok(result.filePath.startsWith('say:'), 'HD voice returns streaming say: path');
    t.ok(result.filePath.includes('vendor=google'), 'HD voice streaming path contains vendor=google');
    t.ok(result.filePath.includes('api_mode=live'), 'HD voice uses api_mode=live');
    t.ok(result.filePath.includes('voice=en-US-Chirp3-HD-Charon'), 'HD voice streaming path contains voice');

    // Test 3: Gemini TTS streaming (api_mode=gemini)
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-US',
      voice: 'Kore',
      model: geminiModel,
      text: 'This is a test of Gemini TTS streaming.',
      instructions: 'Speak naturally.',
      disableTtsCache: true
    });
    t.ok(result.filePath.startsWith('say:'), 'Gemini TTS returns streaming say: path');
    t.ok(result.filePath.includes('vendor=google'), 'Gemini TTS streaming path contains vendor=google');
    t.ok(result.filePath.includes('api_mode=gemini'), 'Gemini TTS uses api_mode=gemini');
    t.ok(result.filePath.includes(`model_name=${geminiModel}`), 'Gemini TTS streaming path contains model_name');
    t.ok(result.filePath.includes('prompt=Speak naturally.'), 'Gemini TTS streaming path contains prompt');

    // Test 4: Gemini TTS with SSML stripping in streaming mode
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-US',
      voice: 'Leda',
      model: geminiModel,
      text: '<speak>This SSML should be stripped.</speak>',
      instructions: 'Speak naturally.',
      disableTtsCache: true
    });
    t.ok(result.filePath.startsWith('say:'), 'Gemini TTS with SSML returns streaming say: path');
    t.ok(!result.filePath.includes('<speak>'), 'SSML tags are stripped from streaming path');
    t.ok(result.filePath.includes('This SSML should be stripped.'), 'Text content is preserved after SSML stripping');

    // Test 5: Gemini TTS with prompt containing special characters
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-US',
      voice: 'Kore',
      model: geminiModel,
      text: 'Testing special characters in prompt.',
      options: { prompt: 'Speak in a warm, friendly tone' },
      disableTtsCache: true
    });
    t.ok(result.filePath.startsWith('say:'), 'Gemini TTS with special chars returns streaming say: path');
    // Commas in prompt should be replaced with semicolons
    t.ok(result.filePath.includes('prompt=Speak in a warm; friendly tone'), 'Commas in prompt are escaped to semicolons');

    // Test 6: options.apiMode override (force live on standard voice)
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-US',
      voice: 'en-US-Wavenet-D',
      text: 'Testing apiMode option override to live.',
      options: { apiMode: 'live' },
      disableTtsCache: true
    });
    t.ok(result.filePath.includes('api_mode=live'), 'options.apiMode=live overrides default for standard voice');

    // Test 7: options.apiMode override (force gemini without model)
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-US',
      voice: 'Kore',
      text: 'Testing apiMode option override to gemini.',
      options: { apiMode: 'gemini' },
      disableTtsCache: true
    });
    t.ok(result.filePath.includes('api_mode=gemini'), 'options.apiMode=gemini overrides default');

    // Test 8: options.apiMode override (force tts on HD voice)
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-US',
      voice: 'en-US-Chirp3-HD-Charon',
      text: 'Testing apiMode option override to tts on HD voice.',
      options: { apiMode: 'tts' },
      disableTtsCache: true
    });
    t.ok(result.filePath.includes('api_mode=tts'), 'options.apiMode=tts overrides HD voice default');

    /* AudioConfig settings (speakingRate, pitch, volumeGainDb) */
    const googleCreds = {
      credentials: {
        client_email: creds.client_email,
        private_key: creds.private_key,
      },
    };

    // Test 9: AudioConfig nested under options.audioConfig, as in google's API docs
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: googleCreds,
      language: 'en-US',
      voice: 'en-US-Wavenet-D',
      text: 'Testing nested audioConfig settings.',
      options: { audioConfig: { speakingRate: 1.4, pitch: -2.5, volumeGainDb: 6 } },
      disableTtsCache: true
    });
    t.ok(result.filePath.includes(',speaking_rate=1.4'), 'nested audioConfig sets speaking_rate');
    t.ok(result.filePath.includes(',pitch=-2.5'), 'nested audioConfig sets pitch');
    t.ok(result.filePath.includes(',volume_gain_db=6'), 'nested audioConfig sets volume_gain_db');

    // Test 10: AudioConfig flat at the top level of options, in camelCase or snake_case
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: googleCreds,
      language: 'en-US',
      voice: 'en-US-Wavenet-D',
      text: 'Testing flat audioConfig settings.',
      options: { speaking_rate: '0.8', volumeGainDb: 3 },
      disableTtsCache: true
    });
    t.ok(result.filePath.includes(',speaking_rate=0.8'), 'flat snake_case speaking_rate is honored');
    t.ok(result.filePath.includes(',volume_gain_db=3'), 'flat camelCase volumeGainDb is honored');
    t.ok(!result.filePath.includes(',pitch='), 'unspecified audioConfig setting is omitted');

    // Test 11: zero is a meaningful value for pitch and volumeGainDb, not an absent one
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: googleCreds,
      language: 'en-US',
      voice: 'en-US-Wavenet-D',
      text: 'Testing zero audioConfig settings.',
      options: { audioConfig: { pitch: 0, volumeGainDb: 0 } },
      disableTtsCache: true
    });
    t.ok(result.filePath.includes(',pitch=0'), 'pitch=0 is passed through rather than dropped');
    t.ok(result.filePath.includes(',volume_gain_db=0'), 'volume_gain_db=0 is passed through rather than dropped');

    // Test 12: non-numeric values are ignored, so they cannot corrupt the freeswitch param string
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: googleCreds,
      language: 'en-US',
      voice: 'en-US-Wavenet-D',
      text: 'Testing invalid audioConfig settings.',
      options: { audioConfig: { speakingRate: 'fast,evil=1', pitch: null, volumeGainDb: '' } },
      disableTtsCache: true
    });
    t.ok(!result.filePath.includes('speaking_rate'), 'non-numeric speakingRate is ignored');
    t.ok(!result.filePath.includes('evil=1'), 'non-numeric value cannot inject extra params');
    t.ok(!result.filePath.includes('pitch='), 'null pitch is ignored');
    t.ok(!result.filePath.includes('volume_gain_db'), 'empty volumeGainDb is ignored');

    // Test 13: no audioConfig supplied leaves the param string untouched
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: googleCreds,
      language: 'en-US',
      voice: 'en-US-Wavenet-D',
      text: 'Testing absent audioConfig settings.',
      disableTtsCache: true
    });
    t.ok(!/speaking_rate|pitch=|volume_gain_db/.test(result.filePath),
      'no audioConfig params are added when none are supplied');

    // Test 14: HD voice (api_mode=live) also carries speaking_rate, the one setting google streams support
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: googleCreds,
      language: 'en-US',
      voice: 'en-US-Chirp3-HD-Charon',
      text: 'Testing audioConfig on an HD voice.',
      options: { audioConfig: { speakingRate: 1.25 } },
      disableTtsCache: true
    });
    t.ok(result.filePath.includes('api_mode=live'), 'HD voice with audioConfig still uses api_mode=live');
    t.ok(result.filePath.includes(',speaking_rate=1.25'), 'HD voice streaming path carries speaking_rate');

  } catch (err) {
    console.error(err);
    t.end(err);
  }
  client.quit();
});

test('Google TTS non-streaming tests (JAMBONES_DISABLE_TTS_STREAMING=true)', async(t) => {
  // Enable streaming disable flag
  process.env.JAMBONES_DISABLE_TTS_STREAMING = 'true';

  // Clear require cache to reload config with new env var
  delete require.cache[require.resolve('../lib/config')];
  delete require.cache[require.resolve('../lib/synth-audio')];
  delete require.cache[require.resolve('..')];

  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.GCP_FILE && !process.env.GCP_JSON_KEY) {
    t.pass('skipping Google TTS non-streaming tests since neither GCP_FILE nor GCP_JSON_KEY provided');
    delete process.env.JAMBONES_DISABLE_TTS_STREAMING;
    return t.end();
  }

  try {
    const str = process.env.GCP_JSON_KEY || fs.readFileSync(process.env.GCP_FILE);
    const creds = JSON.parse(str);
    const geminiModel = process.env.GCP_GEMINI_TTS_MODEL || 'gemini-2.5-flash-tts';

    // Test 1: Standard voice falls back to non-streaming API
    let result = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-US',
      voice: 'en-US-Wavenet-D',
      gender: 'MALE',
      text: 'This is a test with streaming disabled.',
      disableTtsCache: true
    });
    t.ok(!result.filePath.startsWith('say:'), 'Standard voice does NOT return streaming say: path when disabled');
    t.ok(result.filePath.endsWith('.mp3'), 'Standard voice returns mp3 file path');

    // Test 2: HD voice falls back to non-streaming API
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-US',
      voice: 'en-US-Chirp3-HD-Charon',
      text: 'This is a test of HD voice with streaming disabled.',
      disableTtsCache: true
    });
    t.ok(!result.filePath.startsWith('say:'), 'HD voice does NOT return streaming say: path when disabled');
    t.ok(result.filePath.endsWith('.mp3'), 'HD voice returns mp3 file path');

    // Test 3: Gemini TTS falls back to non-streaming API
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: {
        credentials: {
          client_email: creds.client_email,
          private_key: creds.private_key,
        },
      },
      language: 'en-US',
      voice: 'Kore',
      model: geminiModel,
      text: 'This is a test of Gemini TTS with streaming disabled.',
      instructions: 'Speak naturally.',
      disableTtsCache: true
    });
    t.ok(!result.filePath.startsWith('say:'), 'Gemini TTS does NOT return streaming say: path when disabled');
    t.ok(result.filePath.endsWith('.mp3'), 'Gemini TTS returns mp3 file path');

    const googleCreds = {
      credentials: {
        client_email: creds.client_email,
        private_key: creds.private_key,
      },
    };

    /**
     * Test 4: AudioConfig settings are accepted by the synthesize API.
     * Google rejects out-of-range values with a 400, so a successful render also confirms
     * the settings reached the request rather than being silently dropped.
     */
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: googleCreds,
      language: 'en-US',
      voice: 'en-US-Wavenet-D',
      text: 'This is a test of audioConfig with streaming disabled.',
      options: { audioConfig: { speakingRate: 1.4, pitch: -2.5, volumeGainDb: 6 } },
      disableTtsCache: true
    });
    t.ok(result.filePath.endsWith('.mp3'), 'standard voice renders mp3 with audioConfig settings applied');

    /* Test 5: gemini voices ignore the AudioConfig settings rather than failing on them */
    result = await synthAudio(stats, {
      vendor: 'google',
      credentials: googleCreds,
      language: 'en-US',
      voice: 'Kore',
      model: geminiModel,
      text: 'This is a test of audioConfig on Gemini TTS.',
      options: { audioConfig: { speakingRate: 1.4, pitch: -2.5, volumeGainDb: 6 } },
      disableTtsCache: true
    });
    t.ok(result.filePath.endsWith('.mp3'), 'gemini voice renders mp3 with audioConfig settings skipped');

  } catch (err) {
    console.error(err);
    t.end(err);
  } finally {
    // Clean up: restore default behavior
    delete process.env.JAMBONES_DISABLE_TTS_STREAMING;
    delete require.cache[require.resolve('../lib/config')];
    delete require.cache[require.resolve('../lib/synth-audio')];
    delete require.cache[require.resolve('..')];
  }
  client.quit();
});

test('AWS speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  const credentials = awsCredentials();
  if (!credentials) {
    t.pass('skipping AWS speech synth tests since AWS_REGION not provided');
    return t.end();
  }
  try {
    let opts = await synthAudio(stats, {
      vendor: 'aws',
      credentials,
      language: 'en-US',
      voice: 'Joey',
      text: 'This is a test.  This is only a test',
      renderForCaching: true,
    });
    t.ok(!opts.servedFromCache, `successfully synthesized aws audio to ${opts.filePath}`);

    opts = await synthAudio(stats, {
      vendor: 'aws',
      credentials,
      language: 'en-US',
      voice: 'Joey',
      text: 'This is a test.  This is only a test',
      renderForCaching: true,
    });
    t.ok(opts.servedFromCache, `successfully retrieved aws audio from cache ${opts.filePath}`);
  } catch (err) {
    console.error(err);
    t.end(err);
  }
  client.quit();
});

test('AWS speech synth tests by RoleArn', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.AWS_ROLE_ARN || !process.env.AWS_REGION) {
    t.pass('skipping AWS speech synth tests by RoleArn since AWS_ROLE_ARN or AWS_REGION not provided');
    return t.end();
  }
  try {
    let opts = await synthAudio(stats, {
      vendor: 'aws',
      credentials: {
        roleArn: process.env.AWS_ROLE_ARN,
        region: process.env.AWS_REGION,
      },
      language: 'en-US',
      voice: 'Joey',
      // Distinct text on purpose: the 'AWS speech synth tests' above cache audio for
      // the same vendor/voice/language, and identical text would hit that cache entry,
      // making servedFromCache true and this assertion fail.
      text: 'This is a roleArn test.  This is only a roleArn test',
      // Without this, synthPolly returns the mediajam streaming params string, which
      // embeds accessKeyId/secretAccessKey/sessionToken (see lib/synth-audio.js).
      // Every other synth test in this file renders for caching; this one did not,
      // so it printed live credentials into a public CI log.
      renderForCaching: true,
    });
    // Deliberately does not interpolate opts.filePath -- it can carry credentials.
    t.ok(!opts.servedFromCache, 'successfully synthesized aws by roleArn audio');
  } catch (err) {
    console.error(err);
    t.end(err);
  }
  client.quit();
});

test('Azure speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.MICROSOFT_API_KEY || !process.env.MICROSOFT_REGION) {
    t.pass('skipping Microsoft speech synth tests since MICROSOFT_API_KEY or MICROSOFT_REGION not provided');
    return t.end();
  }
  try {
    const longText = `Henry is best known for his six marriages, including his efforts to have his first marriage 
    (to Catherine of Aragon) annulled. His disagreement with Pope Clement VII about such an 
    annulment led Henry to initiate the English Reformation, 
    separating the Church of England from papal authority. He appointed himself Supreme Head of the Church of England 
    and dissolved convents and monasteries, for which he was excommunicated. 
    Henry is also known as "the father of the Royal Navy," as he invested heavily in the navy, 
    increasing its size from a few to more than 50 ships, and established the Navy Board.`;

    let opts = await synthAudio(stats, {
      vendor: 'microsoft',
      credentials: {
        api_key: process.env.MICROSOFT_API_KEY,
        region: process.env.MICROSOFT_REGION,
      },
      language: 'en-US',
      voice: 'en-US-ChristopherNeural',
      text: longText,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthesized microsoft audio to ${opts.filePath}`);
    if (process.env.JAMBONES_HTTP_PROXY_IP && process.env.JAMBONES_HTTP_PROXY_PORT) {
      t.pass('successfully used proxy to reach microsoft tts service');
    }

    opts = await synthAudio(stats, {
      vendor: 'microsoft',
      credentials: {
        api_key: process.env.MICROSOFT_API_KEY,
        region: process.env.MICROSOFT_REGION,
      },
      language: 'en-US',
      voice: 'en-US-ChristopherNeural',
      text: longText,
      renderForCaching: true
    });
    t.ok(opts.servedFromCache, `successfully retrieved microsoft audio from cache ${opts.filePath}`);
  } catch (err) {
    console.error(err);
    t.end(err);
  }
  client.quit();
});

test('Azure SSML tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.MICROSOFT_API_KEY || !process.env.MICROSOFT_REGION) {
    t.pass('skipping Microsoft speech synth tests since MICROSOFT_API_KEY or MICROSOFT_REGION not provided');
    return t.end();
  }
  try {
    const text = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="en-US">
    <voice name="en-US-JennyMultilingualNeural">
    <mstts:express-as style="cheerful" styledegree="2">That'd be just amazing!
    </mstts:express-as>
    </voice>
    </speak>`;

    let opts = await synthAudio(stats, {
      vendor: 'microsoft',
      credentials: {
        api_key: process.env.MICROSOFT_API_KEY,
        region: process.env.MICROSOFT_REGION,
      },
      language: 'en-US',
      voice: 'en-US-ChristopherNeural',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthesized microsoft audio to ${opts.filePath}`);
    if (process.env.JAMBONES_HTTP_PROXY_IP && process.env.JAMBONES_HTTP_PROXY_PORT) {
      t.pass('successfully used proxy to reach microsoft tts service');
    }

    opts = await synthAudio(stats, {
      vendor: 'microsoft',
      credentials: {
        api_key: process.env.MICROSOFT_API_KEY,
        region: process.env.MICROSOFT_REGION,
      },
      language: 'en-US',
      voice: 'en-US-ChristopherNeural',
      text,
      renderForCaching: true
    });
    t.ok(opts.servedFromCache, `successfully retrieved microsoft audio from cache ${opts.filePath}`);
  } catch (err) {
    console.error(err);
    t.end(err);
  }
  client.quit();
});


test('Azure custom voice speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.MICROSOFT_CUSTOM_API_KEY || !process.env.MICROSOFT_DEPLOYMENT_ID || !process.env.MICROSOFT_CUSTOM_REGION) {
    t.pass('skipping Microsoft speech synth custom voice tests since MICROSOFT_CUSTOM_API_KEY or MICROSOFT_DEPLOYMENT_ID or MICROSOFT_CUSTOM_REGION not provided');
    return t.end();
  }
  try {
    const text = 'Hi, this is my custom voice. How does it sound to you?  Do I have a future as a virtual bot?';
    let opts = await synthAudio(stats, {
      vendor: 'microsoft',
      credentials: {
        api_key: process.env.MICROSOFT_CUSTOM_API_KEY,
        region: process.env.MICROSOFT_CUSTOM_REGION,
        use_custom_tts: true,
        custom_tts_endpoint: process.env.MICROSOFT_DEPLOYMENT_ID,
      },
      language: 'en-US',
      voice: process.env.MICROSOFT_CUSTOM_VOICE,
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthesized microsoft audio to ${opts.filePath}`);

    opts = await synthAudio(stats, {
      vendor: 'microsoft',
      credentials: {
        api_key: process.env.MICROSOFT_CUSTOM_API_KEY,
        region: process.env.MICROSOFT_CUSTOM_REGION,
        use_custom_tts: true,
        custom_tts_endpoint: process.env.MICROSOFT_DEPLOYMENT_ID,
      },
      language: 'en-US',
      voice: process.env.MICROSOFT_CUSTOM_VOICE,
      text,
      renderForCaching: true
    });
    t.ok(opts.servedFromCache, `successfully retrieved microsoft custom voice audio from cache ${opts.filePath}`);
  } catch (err) {
    console.error(err);
    t.end(err);
  }
  client.quit();
});

test('Nvidia speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.RIVA_URI) {
    t.pass('skipping Nvidia speech synth tests since RIVA_URI not provided');
    return t.end();
  }
  try {
    let opts = await synthAudio(stats, {
      vendor: 'nvidia',
      credentials: {
        riva_server_uri: process.env.RIVA_URI,
      },
      language: 'en-US',
      voice: 'English-US.Female-1',
      text: 'This is a test.  This is only a test',
    });
    t.ok(!opts.servedFromCache, `successfully synthesized nuance audio to ${opts.filePath}`);

    opts = await synthAudio(stats, {
      vendor: 'nvidia',
      credentials: {
        riva_server_uri: process.env.RIVA_URI,
      },
      language: 'en-US',
      voice: 'English-US.Female-1',
      text: 'This is a test.  This is only a test',
    });
    t.ok(opts.servedFromCache, `successfully retrieved nuance audio from cache ${opts.filePath}`);
  } catch (err) {
    console.error(err);
    t.end(err);
  }
  client.quit();
});

test('Custom Vendor speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  try {
    let opts = await synthAudio(stats, {
      vendor: 'custom:somethingnew',
      credentials: {
        use_for_tts: 1,
        custom_tts_url: "http://127.0.0.1:3100/somethingnew",
        auth_token: 'some_jwt_token'
      },
      language: 'en-US',
      voice: 'English-US.Female-1',
      text: 'This is a test.  This is only a test',
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthesized custom vendor audio to ${opts.filePath}`);
    t.ok(opts.filePath.endsWith('wav'), 'audio is cached as wav file');
    let obj = await getJSON(`http://127.0.0.1:3100/lastRequest/somethingnew`);
    t.ok(obj.headers.Authorization == 'Bearer some_jwt_token', 'Custom Vendor Authentication Header is correct');
    t.ok(obj.body.language == 'en-US', 'Custom Vendor Language is correct');
    t.ok(obj.body.voice == 'English-US.Female-1', 'Custom Vendor voice is correct');
    t.ok(obj.body.type == 'text', 'Custom Vendor type is correct');
    t.ok(obj.body.text == 'This is a test.  This is only a test', 'Custom Vendor text is correct');

    // Checking if cache is stored with wav format
    opts = await synthAudio(stats, {
      vendor: 'custom:somethingnew',
      credentials: {
        use_for_tts: 1,
        custom_tts_url: "http://127.0.0.1:3100/somethingnew",
        auth_token: 'some_jwt_token'
      },
      language: 'en-US',
      voice: 'English-US.Female-1',
      text: 'This is a test.  This is only a test',
      renderForCaching: true
    });
    t.ok(opts.servedFromCache, `successfully get custom vendor cached audio to ${opts.filePath}`);
    t.ok(opts.filePath.endsWith('wav'), 'audio is cached as wav file');

    opts = await synthAudio(stats, {
      vendor: 'custom:somethingnew2',
      credentials: {
        use_for_tts: 1,
        custom_tts_url: "http://127.0.0.1:3100/somethingnew2",
        auth_token: 'some_jwt_token'
      },
      language: 'en-US',
      voice: 'English-US.Female-1',
      text: '<speak>This is a test.  This is only a test</speak>',
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthesized Custom Vendor audio to ${opts.filePath}`);
    obj = await getJSON(`http://127.0.0.1:3100/lastRequest/somethingnew2`);
    t.ok(obj.body.type == 'ssml', 'Custom Vendor type is correct');
    t.ok(obj.body.text == '<speak>This is a test.  This is only a test</speak>');
  } catch (err) {
    console.error(err);
    t.end(err);
  }
  client.quit();
});

test('Elevenlabs speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.ELEVENLABS_API_KEY || !process.env.ELEVENLABS_VOICE_ID || !process.env.ELEVENLABS_MODEL_ID) {
    t.pass('skipping ElevenLabs speech synth tests since ELEVENLABS_API_KEY or ELEVENLABS_VOICE_ID or ELEVENLABS_MODEL_ID not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambones!';
  try {
    let opts = await synthAudio(stats, {
      vendor: 'elevenlabs',
      credentials: {
        api_key: process.env.ELEVENLABS_API_KEY,
        model_id: process.env.ELEVENLABS_MODEL_ID,
        options: JSON.stringify({
          optimize_streaming_latency: 1,
          voice_settings: {
            similarity_boost: 1,
            stability: 0.8,
            style: 1,
            use_speaker_boost: true
          }
        })
      },
      language: 'en-US',
      voice: process.env.ELEVENLABS_VOICE_ID,
      text,
    });
    t.ok(!opts.servedFromCache, `successfully synthesized eleven audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('Elevenlabs: say string carries the language code', async(t) => {
  delete process.env.JAMBONES_DISABLE_TTS_STREAMING;
  delete require.cache[require.resolve('../lib/config')];
  delete require.cache[require.resolve('../lib/synth-audio')];
  delete require.cache[require.resolve('..')];
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);
  const say = async(credentials, options) => (await synthAudio(stats, {
    vendor: 'elevenlabs', credentials: {api_key: 'k', model_id: 'eleven_v4_turbo', ...credentials},
    options, language: 'ca-ES', voice: 'v1', text: 'bon dia', disableTtsCache: true
  })).filePath;
  try {
    t.ok((await say({language_code: 'ca'})).includes(',language_code=ca}'), 'code resolved by the caller is sent');
    t.ok(!(await say({})).includes('language_code'), 'nothing is sent without a code');
    t.ok((await say({language_code: 'ca'}, {language_code: 'es-ES'})).includes(',language_code=ca}'),
      'code resolved by the caller wins over the raw option');
    t.ok((await say({}, {language_code: 'es'})).includes(',language_code=es}'), 'options.language_code is sent');
    t.ok((await say({}, {language_code: 'pt-BR'})).includes(',language_code=pt}'), 'a region is dropped');
    t.ok(!(await say({}, {language_code: 'english'})).includes('language_code'), 'a word is not a code');
    t.ok(!(await say({}, {language_code: 'es,api_uri=evil.example'})).includes('evil'),
      'a value that is not a code is dropped');
    t.ok((await say({options: JSON.stringify({language_code: 'pt'})})).includes(',language_code=pt}'),
      'credential options are honoured');
  } catch (err) {
    t.end(err);
  }
  client.quit();
});

test('Viadialog: login token is cached and used for say and render', async(t) => {
  const http = require('http');
  delete process.env.JAMBONES_DISABLE_TTS_STREAMING;
  delete require.cache[require.resolve('../lib/config')];
  delete require.cache[require.resolve('../lib/synth-audio')];
  delete require.cache[require.resolve('..')];
  const fn = require('..');
  const {synthAudio, getViadialogAccessToken, client} = fn(opts, logger);
  const seen = {logins: 0, tts: []};
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => body += d);
    req.on('end', () => {
      if (req.url.startsWith('/gw/auth/login')) {
        seen.logins++;
        const {username, password, slug} = JSON.parse(body);
        if (username !== 'u1' || password !== 'p1' || slug !== 's1') {
          res.writeHead(401);
          return res.end();
        }
        res.writeHead(200, {'Content-Type': 'application/json'});
        return res.end(JSON.stringify({access_token: 'tok-abc', expires_in: 43199}));
      }
      seen.tts.push({url: req.url, auth: req.headers['authorization'], body: JSON.parse(body)});
      res.writeHead(200, {'Content-Type': 'audio/mpeg'});
      res.end(Buffer.alloc(1024));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const credentials = {
    username: 'u1', password: 'p1', slug: `s1`,
    auth_uri: `${base}/gw/auth/login?run=${Date.now()}`,
    tts_uri: `ws://127.0.0.1:${server.address().port}/rgw/viatone/elevenlabs-standard/`
  };
  try {
    seen.logins = 0;
    const say = await synthAudio(stats, {
      vendor: 'viadialog', credentials, language: 'fr-FR', voice: 'cecile', text: 'bonjour', disableTtsCache: true
    });
    t.ok(say.filePath.startsWith('say:{api_key=tok-abc,'), 'say string carries the access token');
    t.ok(say.filePath.includes(',vendor=viadialog,') && say.filePath.includes(',language=fr,'),
      'say string names the vendor and a bare language code');
    t.ok(say.filePath.endsWith('}bonjour'), 'say string ends with the text');

    await synthAudio(stats, {
      vendor: 'viadialog', credentials, language: 'de-DE', voice: 'cecile', text: 'hallo',
      renderForCaching: true, disableTtsCache: true
    });
    t.equal(seen.logins, 1, 'second synth reuses the cached token');
    t.equal(seen.tts.length, 1, 'render path reached the tts server');
    t.equal(seen.tts[0].url, '/rgw/viatone/elevenlabs-standard/v1/text-to-speech/cecile?output_format=mp3_44100_128',
      'render path keeps the base path');
    t.equal(seen.tts[0].auth, 'Bearer tok-abc', 'render path sends the token as bearer');
    t.equal(seen.tts[0].body.language_code, undefined, 'unsupported language is omitted');

    try {
      await synthAudio(stats, {
        vendor: 'viadialog', credentials, language: 'fr-FR', voice: 'cecile,api_uri=https://evil.example',
        text: 'x', disableTtsCache: true
      });
      t.fail('a voice with control characters should be rejected');
    } catch (err) {
      t.ok(/viadialog voice may only contain/.test(err.message), 'voice cannot inject control-string fields');
    }

    for (const [field, value, re] of [
      ['tts_uri', 'wss://h.example,api_uri=https://evil.example', /tts_uri must be/],
      ['tts_model_id', 'm}spoken', /tts_model_id may only contain/],
    ]) {
      try {
        await synthAudio(stats, {
          vendor: 'viadialog', credentials: {...credentials, [field]: value}, language: 'fr-FR', voice: 'cecile',
          text: 'x', disableTtsCache: true
        });
        t.fail(`a ${field} with control characters should be rejected`);
      } catch (err) {
        t.ok(re.test(err.message), `${field} cannot inject control-string fields`);
      }
    }

    try {
      await getViadialogAccessToken({...credentials, password: 'wrong'});
      t.fail('bad password should fail');
    } catch (err) {
      t.ok(/login failed: 401/.test(err.message), 'bad password surfaces the login failure');
    }
    t.end();
  } catch (err) {
    console.error(err);
    t.end(err);
  } finally {
    server.close();
    client.quit();
  }
});

test('Cartesia speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.CARTESIA_API_KEY) {
    t.pass('skipping Cartesia speech synth tests since CARTESIA_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambones! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'cartesia',
      credentials: {
        api_key: process.env.CARTESIA_API_KEY,
        model_id: 'sonic-3.6',
        options: JSON.stringify({
          speed: 1,
        })
      },
      language: 'en',
      voice: '694f9389-aac1-45b6-b726-9d9369183238',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully cartesia eleven audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('gradium speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.GRADIUM_API_KEY) {
    t.pass('skipping gradium speech synth tests since GRADIUM_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambones! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'gradium',
      credentials: {
        api_key: process.env.GRADIUM_API_KEY,
        model_id: 'default'
      },
      voice: 'YTpq7expH9539ERJ',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed gradium audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('kugelaudio speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.KUGELAUDIO_API_KEY) {
    t.pass('skipping kugelaudio speech synth tests since KUGELAUDIO_API_KEY is not provided');
    return t.end();
  }
  const text = 'Guten Tag und willkommen bei jambonz! Ihre Bestellung kostet 12,99 Euro. ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'kugelaudio',
      credentials: {
        api_key: process.env.KUGELAUDIO_API_KEY,
        model_id: 'kugel-3'
      },
      language: 'de-DE',
      voice: '1930',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed kugelaudio audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('speechify speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.SPEECHIFY_API_KEY) {
    t.pass('skipping speechify speech synth tests since SPEECHIFY_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'speechify',
      credentials: {
        api_key: process.env.SPEECHIFY_API_KEY
      },
      language: 'en-US',
      voice: 'geffen_32',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed speechify audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('giggy speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.GIGGY_API_KEY) {
    t.pass('skipping giggy speech synth tests since GIGGY_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'giggy',
      credentials: {
        api_key: process.env.GIGGY_API_KEY
      },
      language: 'en-US',
      voice: process.env.GIGGY_VOICE_ID || '8f5aee7d-dd96-41c4-b04f-19bff046b02a',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed giggy audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('svara speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.SVARA_API_KEY) {
    t.pass('skipping svara speech synth tests since SVARA_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'svara',
      credentials: {
        api_key: process.env.SVARA_API_KEY
      },
      language: 'en-US',
      voice: process.env.SVARA_VOICE_ID || 'sv_a5thzx8v',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed svara audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('paxa speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.PAXA_API_KEY) {
    t.pass('skipping paxa speech synth tests since PAXA_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'paxa',
      credentials: {
        api_key: process.env.PAXA_API_KEY
      },
      language: 'en-US',
      voice: process.env.PAXA_VOICE_ID || 'khanomkrok',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed paxa audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('soniox speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.SONIOX_API_KEY) {
    t.pass('skipping soniox speech synth tests since SONIOX_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'soniox',
      credentials: {
        api_key: process.env.SONIOX_API_KEY
      },
      language: 'en-US',
      voice: process.env.SONIOX_VOICE_ID || 'Adrian',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed soniox audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('gnani speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.GNANI_API_KEY) {
    t.pass('skipping gnani speech synth tests since GNANI_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'gnani',
      credentials: {
        api_key: process.env.GNANI_API_KEY
      },
      language: 'en-IN',
      voice: process.env.GNANI_VOICE_ID || 'Kaveri',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed gnani audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('minimax speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.MINIMAX_API_KEY) {
    t.pass('skipping minimax speech synth tests since MINIMAX_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'minimax',
      credentials: {
        api_key: process.env.MINIMAX_API_KEY
      },
      language: 'en-US',
      voice: process.env.MINIMAX_VOICE_ID || 'English_expressive_narrator',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed minimax audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('minimax streaming say: params', async(t) => {
  delete process.env.JAMBONES_DISABLE_TTS_STREAMING;
  delete require.cache[require.resolve('../lib/config')];
  delete require.cache[require.resolve('../lib/synth-audio')];
  delete require.cache[require.resolve('..')];

  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  try {
    let result = await synthAudio(stats, {
      vendor: 'minimax',
      credentials: {api_key: process.env.MINIMAX_API_KEY || 'dummy'},
      language: 'en-US',
      voice: 'English_expressive_narrator',
      text: 'This is a test of minimax streaming.',
      options: {language_boost: 'Chinese,Yue', english_normalization: true, continuous_sound: true},
      disableTtsCache: true
    });
    t.ok(result.filePath.startsWith('say:'), 'minimax returns streaming say: path');
    t.ok(result.filePath.includes(',language_boost=Chinese;Yue'), 'language_boost commas are encoded');
    t.ok(!result.filePath.includes('Chinese,Yue'), 'raw comma never reaches the say: params');
    t.ok(result.filePath.includes(',english_normalization=true'), 'english_normalization stays on the ws path');
    t.ok(result.filePath.includes(',continuous_sound=true'), 'continuous_sound stays on the ws path');

    result = await synthAudio(stats, {
      vendor: 'minimax',
      credentials: {api_key: process.env.MINIMAX_API_KEY || 'dummy'},
      language: 'en-US',
      voice: 'English_expressive_narrator',
      text: 'This is a test of minimax streaming.',
      disableTtsCache: true
    });
    t.ok(!result.filePath.includes('language_boost='), 'language_boost omitted when unset');
    t.ok(!result.filePath.includes('undefined'), 'no undefined values in the say: params');
  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('neuphonic speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.NEUPHONIC_API_KEY) {
    t.pass('skipping neuphonic speech synth tests since NEUPHONIC_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'neuphonic',
      credentials: {
        api_key: process.env.NEUPHONIC_API_KEY
      },
      language: 'en-US',
      voice: process.env.NEUPHONIC_VOICE_ID || 'eeb488b8-d532-4235-aa57-f070cfc44750',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed neuphonic audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('camb streaming say: params', async(t) => {
  delete process.env.JAMBONES_DISABLE_TTS_STREAMING;
  delete require.cache[require.resolve('../lib/config')];
  delete require.cache[require.resolve('../lib/synth-audio')];
  delete require.cache[require.resolve('..')];

  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  try {
    let result = await synthAudio(stats, {
      vendor: 'camb',
      credentials: {api_key: process.env.CAMB_API_KEY || 'dummy'},
      language: 'en-US',
      voice: '147320',
      text: 'This is a test of camb streaming.',
      options: {user_instructions: 'Warm, clear, and\nconversational.', speaking_rate: 1.1},
      disableTtsCache: true
    });
    t.ok(result.filePath.startsWith('say:'), 'camb returns streaming say: path');
    t.ok(result.filePath.includes(',user_instructions=Warm; clear; and conversational.'),
      'user_instructions commas and newlines are encoded');
    t.ok(!result.filePath.includes('Warm, clear'), 'raw comma never reaches the say: params');
    t.ok(result.filePath.includes(',speaking_rate=1.1'), 'other options pass through unchanged');

    result = await synthAudio(stats, {
      vendor: 'camb',
      credentials: {api_key: process.env.CAMB_API_KEY || 'dummy'},
      language: 'en-US',
      voice: '147320',
      text: 'This is a test of camb streaming.',
      disableTtsCache: true
    });
    t.ok(!result.filePath.includes('user_instructions='), 'user_instructions omitted when unset');
    t.ok(!result.filePath.includes('undefined'), 'no undefined values in the say: params');
  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('camb speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.CAMB_API_KEY) {
    t.pass('skipping camb speech synth tests since CAMB_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'camb',
      credentials: {
        api_key: process.env.CAMB_API_KEY
      },
      language: 'en-US',
      voice: process.env.CAMB_VOICE_ID || '147320',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed camb audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('asyncai speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.ASYNCAI_API_KEY) {
    t.pass('skipping asyncai speech synth tests since ASYNCAI_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'asyncai',
      credentials: {
        api_key: process.env.ASYNCAI_API_KEY
      },
      language: 'en-US',
      voice: process.env.ASYNCAI_VOICE_ID || 'e0f39dc4-f691-4e78-bba5-5c636692cc04',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed asyncai audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('respeecher speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.RESPEECHER_API_KEY) {
    t.pass('skipping respeecher speech synth tests since RESPEECHER_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'respeecher',
      credentials: {
        api_key: process.env.RESPEECHER_API_KEY
      },
      language: 'en-US',
      voice: process.env.RESPEECHER_VOICE_ID || 'samantha',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed respeecher audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('bland speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.BLAND_API_KEY) {
    t.pass('skipping bland speech synth tests since BLAND_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'bland',
      credentials: {
        api_key: process.env.BLAND_API_KEY
      },
      language: 'en-US',
      voice: process.env.BLAND_VOICE_ID || '29158307-9893-4149-8a75-bc9ce313d64e',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed bland audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('simplismart speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.SIMPLISMART_API_KEY) {
    t.pass('skipping simplismart speech synth tests since SIMPLISMART_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'simplismart',
      credentials: {
        api_key: process.env.SIMPLISMART_API_KEY,
        ...(process.env.SIMPLISMART_API_URI && {api_uri: process.env.SIMPLISMART_API_URI}),
        ...(process.env.SIMPLISMART_MODEL_ID && {model_id: process.env.SIMPLISMART_MODEL_ID})
      },
      language: 'en-US',
      voice: process.env.SIMPLISMART_VOICE_ID || 'tara',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed simplismart audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('spitch speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.SPITCH_API_KEY) {
    t.pass('skipping spitch speech synth tests since SPITCH_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'spitch',
      credentials: {
        api_key: process.env.SPITCH_API_KEY,
        ...(process.env.SPITCH_API_URI && {api_uri: process.env.SPITCH_API_URI})
      },
      language: 'en-US',
      voice: process.env.SPITCH_VOICE_ID || 'lina',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed spitch audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('phonic speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.PHONIC_API_KEY) {
    t.pass('skipping phonic speech synth tests since PHONIC_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'phonic',
      credentials: {
        api_key: process.env.PHONIC_API_KEY,
        ...(process.env.PHONIC_API_URI && {api_uri: process.env.PHONIC_API_URI})
      },
      language: 'en-US',
      voice: process.env.PHONIC_VOICE_ID || 'sabrina',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed phonic audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('phonic REST request and say url', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);
  const http = require('http');
  let seen;
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => raw += d);
    req.on('end', () => {
      seen = {url: req.url, auth: req.headers.authorization, body: JSON.parse(raw)};
      res.writeHead(200, {'Content-Type': 'application/octet-stream'});
      res.end(Buffer.alloc(480));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const credentials = {
      api_key: 'test-key',
      api_uri: `http://127.0.0.1:${server.address().port}`,
      options: JSON.stringify({speed: 1.3})
    };
    const r = await synthAudio(stats, {
      vendor: 'phonic', credentials, language: 'nb-NO', voice: 'grant',
      text: 'phonic rest ' + Date.now(), renderForCaching: true, disableTtsCache: true
    });
    t.equal(seen.url, '/v1/tts/stream', 'stream endpoint');
    t.equal(seen.auth, 'Bearer test-key', 'bearer auth');
    t.deepEqual(seen.body.languages, ['no'], 'nb maps to no');
    t.equal(seen.body.voice_id, 'grant', 'voice_id');
    t.equal(seen.body.output_format, 'pcm_24000', 'raw 24k pcm');
    t.equal(seen.body.speed, 1.3, 'speed from credential options');
    t.notOk('model' in seen.body, 'model left out when unset');
    t.ok(r.filePath.endsWith('.r24'), 'headerless 24k cache file');

    const say = await synthAudio(stats, {
      vendor: 'phonic', credentials: {api_key: 'K'}, language: 'xx-YY', voice: 'sabrina',
      options: {model_id: 'merritt'}, text: 'phonic say ' + Date.now(), disableTtsCache: true
    });
    t.ok(say.filePath.startsWith('say:{api_key=K,'), 'say url');
    t.ok(say.filePath.includes(',vendor=phonic,voice=sabrina,'), 'vendor and voice');
    t.ok(say.filePath.includes(',model_id=merritt}'), 'model_id');
    t.end();
  } catch (err) {
    t.end(err);
  } finally {
    server.close();
    client.quit();
  }
});

test('kokoro speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.KOKORO_API_URI) {
    t.pass('skipping kokoro speech synth tests since KOKORO_API_URI is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'kokoro',
      credentials: {
        api_uri: process.env.KOKORO_API_URI,
        ...(process.env.KOKORO_API_KEY && {api_key: process.env.KOKORO_API_KEY})
      },
      language: 'en-US',
      voice: process.env.KOKORO_VOICE_ID || 'af_heart',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed kokoro audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('phonon REST request, error and say url', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);
  const http = require('http');
  let seen;
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => raw += d);
    req.on('end', () => {
      seen = {url: req.url, auth: req.headers.authorization, body: JSON.parse(raw)};
      if (seen.body.voice === 'nobody') {
        res.writeHead(400, {'Content-Type': 'application/json'});
        return res.end(JSON.stringify({error: {code: null, message: 'unknown voice \'nobody\'',
          param: 'voice', type: 'invalid_request_error'}}));
      }
      res.writeHead(200, {'Content-Type': 'audio/pcm'});
      res.end(Buffer.alloc(480));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = server.address().port;
    const r = await synthAudio(stats, {
      vendor: 'phonon', credentials: {api_uri: `HTTP://127.0.0.1:${port}/v1/`}, language: 'en-US',
      voice: 'Harper', text: 'phonon rest ' + Date.now(), renderForCaching: true, disableTtsCache: true
    });
    t.equal(seen.url, '/v1/audio/speech', 'speech endpoint, /v1 base_url stripped');
    t.equal(seen.auth, undefined, 'no auth without api_key');
    t.deepEqual(Object.keys(seen.body).sort(), ['input', 'response_format', 'voice'], 'no model or language');
    t.equal(seen.body.response_format, 'pcm', 'raw pcm');
    t.ok(r.filePath.endsWith('.r24'), 'headerless 24k cache file');

    await synthAudio(stats, {
      vendor: 'phonon', credentials: {api_uri: `http://127.0.0.1:${port}`, api_key: 'K'}, language: 'en-US',
      voice: 'Harper', text: 'phonon auth ' + Date.now(), renderForCaching: true, disableTtsCache: true
    });
    t.equal(seen.auth, 'Bearer K', 'bearer auth when api_key is set');

    const inputs = [];
    server.on('request', (req) => {
      let raw = '';
      req.on('data', (d) => raw += d);
      req.on('end', () => inputs.push(JSON.parse(raw).input));
    });
    const long = ('Hé said the table is ready. ').repeat(200) + 'Done ' + Date.now();
    const big = await synthAudio(stats, {
      vendor: 'phonon', credentials: {api_uri: `http://127.0.0.1:${port}`}, language: 'en-US',
      voice: 'Harper', text: long, renderForCaching: true, disableTtsCache: true
    });
    t.equal(inputs.length, 2, 'text over 4096 chars is sent in two requests');
    t.ok(inputs.every((i) => [...i].length <= 4096), 'each request within the limit');
    t.equal(inputs.join(''), long, 'no text lost at the cut');
    t.ok(inputs[0].endsWith('.'), 'cut at a sentence end');
    t.equal(require('fs').statSync(big.filePath).size, 960, 'audio of both requests concatenated');

    try {
      await synthAudio(stats, {
        vendor: 'phonon', credentials: {api_uri: `http://127.0.0.1:${port}`}, language: 'en-US',
        voice: 'nobody', text: 'phonon bad voice ' + Date.now(), renderForCaching: true, disableTtsCache: true
      });
      t.fail('unknown voice should throw');
    } catch (err) {
      t.equal(err.message, 'unknown voice \'nobody\'', 'OpenAI-shaped error message surfaced');
    }

    const say = await synthAudio(stats, {
      vendor: 'phonon', credentials: {api_uri: 'http://phonon:8880'}, language: 'en-US', voice: 'Harper',
      text: 'phonon say ' + Date.now(), disableTtsCache: true
    });
    t.ok(say.filePath.includes(',vendor=phonon,voice=Harper,write_cache_file=0,api_uri=http://phonon:8880}'),
      'say url without model or api_key');
    t.end();
  } catch (err) {
    t.end(err);
  } finally {
    server.close();
    client.quit();
  }
});

test('vakyam speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.VAKYAM_API_KEY) {
    t.pass('skipping vakyam speech synth tests since VAKYAM_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'vakyam',
      credentials: {
        api_key: process.env.VAKYAM_API_KEY
      },
      language: 'en-IN',
      voice: process.env.VAKYAM_VOICE_ID || 'Archana',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed vakyam audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('groq speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.GROQ_API_KEY) {
    t.pass('skipping groq speech synth tests since GROQ_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'groq',
      credentials: {
        api_key: process.env.GROQ_API_KEY
      },
      language: 'en-US',
      voice: process.env.GROQ_VOICE_ID || 'autumn',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed groq audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('groq http api_uri uses plain http on the REST path', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);
  const http = require('http');
  let seen;
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => body += c);
    req.on('end', () => {
      seen = {url: req.url, auth: req.headers.authorization, body: JSON.parse(body)};
      res.writeHead(200, {'Content-Type': 'audio/wav'});
      res.end(Buffer.from('RIFF0000WAVE'));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    await synthAudio(stats, {
      vendor: 'groq',
      credentials: {api_key: 'test-key', api_uri: `http://127.0.0.1:${server.address().port}`},
      language: 'en-US',
      voice: 'autumn',
      text: 'groq http scheme ' + Date.now(),
      renderForCaching: true,
      disableTtsCache: true
    });
    t.equal(seen?.url, '/openai/v1/audio/speech', 'request reached the http proxy');
    t.equal(seen?.auth, 'Bearer test-key', 'api key sent as bearer');
    t.equal(seen?.body?.voice, 'autumn', 'voice in body');
    t.end();
  } catch (err) {
    t.end(err);
  } finally {
    server.close();
    client.quit();
  }
});

for (const {vendor, voice, scheme = 'http'} of [{vendor: 'spitch', voice: 'lucy'},
  {vendor: 'speechmatics', voice: 'sarah'}, {vendor: 'spitch', voice: 'lucy', scheme: 'HTTP'}]) {
  test(`${vendor} ${scheme}:// api_uri uses plain http on the REST path`, async(t) => {
    const fn = require('..');
    const {synthAudio, client} = fn(opts, logger);
    const http = require('http');
    let seen;
    const server = http.createServer((req, res) => {
      seen = {method: req.method, url: req.url};
      req.resume();
      req.on('end', () => {
        res.writeHead(200, {'Content-Type': 'audio/pcm'});
        res.end(Buffer.alloc(320));
      });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      await synthAudio(stats, {
        vendor,
        credentials: {api_key: 'test-key', api_uri: `${scheme}://127.0.0.1:${server.address().port}`},
        language: 'en-US',
        voice,
        text: `${vendor} ${scheme} scheme ` + Date.now(),
        renderForCaching: true,
        disableTtsCache: true
      }).catch(() => {});
      t.equal(seen?.method, 'POST', 'request reached the http proxy');
      t.end();
    } finally {
      server.close();
      client.quit();
    }
  });
}

test('hume speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.HUME_API_KEY) {
    t.pass('skipping hume speech synth tests since HUME_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'hume',
      credentials: {
        api_key: process.env.HUME_API_KEY
      },
      language: 'en-US',
      voice: process.env.HUME_VOICE_ID || 'Ava Song',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed hume audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('speechmatics speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.SPEECHMATICS_API_KEY) {
    t.pass('skipping speechmatics speech synth tests since SPEECHMATICS_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'speechmatics',
      credentials: {
        api_key: process.env.SPEECHMATICS_API_KEY
      },
      language: 'en-GB',
      voice: 'sarah',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed speechmatics audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('sarvam speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.SARVAM_API_KEY) {
    t.pass('skipping sarvam speech synth tests since SARVAM_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'sarvam',
      credentials: {
        api_key: process.env.SARVAM_API_KEY
      },
      language: 'en-IN',
      voice: process.env.SARVAM_VOICE_ID || 'simran_en_customer',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed sarvam audio to ${opts.filePath}`);

    const opts2 = await synthAudio(stats, {
      vendor: 'sarvam',
      credentials: {
        api_key: process.env.SARVAM_API_KEY
      },
      language: 'en-IN',
      voice: process.env.SARVAM_VOICE_ID || 'simran_en_customer',
      options: {enable_cached_responses: 'false', pace: 1.1},
      text: text + ' options',
      renderForCaching: true
    });
    t.ok(!opts2.servedFromCache, `successfully synthed sarvam audio with options to ${opts2.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('smallestai speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.SMALLESTAI_API_KEY) {
    t.pass('skipping smallestai speech synth tests since SMALLESTAI_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'smallestai',
      credentials: {
        api_key: process.env.SMALLESTAI_API_KEY
      },
      language: 'en-US',
      voice: process.env.SMALLESTAI_VOICE_ID || 'kaitlyn',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed smallestai audio to ${opts.filePath}`);

    /* REST path accepts session_id/request_id in the body and x-expire-content header */
    const withIds = await synthAudio(stats, {
      vendor: 'smallestai',
      credentials: {
        api_key: process.env.SMALLESTAI_API_KEY
      },
      language: 'en-US',
      voice: process.env.SMALLESTAI_VOICE_ID || 'kaitlyn',
      text: `${text} with ids`,
      options: {session_id: 'jambonz-test', request_id: `req-${Date.now()}`, expire_content: 3600},
      renderForCaching: true,
      disableTtsCache: true
    });
    t.ok(!withIds.servedFromCache, 'smallestai REST synth succeeds with session_id/request_id/expire_content');

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('smallestai streaming say: params', async(t) => {
  delete process.env.JAMBONES_DISABLE_TTS_STREAMING;
  delete require.cache[require.resolve('../lib/config')];
  delete require.cache[require.resolve('../lib/synth-audio')];
  delete require.cache[require.resolve('..')];

  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  try {
    /* streaming path builds the say: string without calling smallest.ai */
    let result = await synthAudio(stats, {
      vendor: 'smallestai',
      credentials: {api_key: process.env.SMALLESTAI_API_KEY || 'dummy'},
      language: 'en-US',
      voice: 'kaitlyn',
      text: 'This is a test of smallestai streaming.',
      options: {session_id: 'sess-1', request_id: 'req-1', expire_content: 3600},
      disableTtsCache: true
    });
    t.ok(result.filePath.startsWith('say:'), 'smallestai returns streaming say: path');
    t.ok(result.filePath.includes(',session_id=sess-1'), 'session_id reaches the say: params');
    t.ok(result.filePath.includes(',request_id=req-1'), 'request_id reaches the say: params');
    t.ok(result.filePath.includes(',expire_content=3600'), 'expire_content reaches the say: params');

    result = await synthAudio(stats, {
      vendor: 'smallestai',
      credentials: {api_key: process.env.SMALLESTAI_API_KEY || 'dummy'},
      language: 'en-US',
      voice: 'kaitlyn',
      text: 'This is a test of smallestai streaming.',
      disableTtsCache: true
    });
    t.ok(!result.filePath.includes('session_id='), 'session_id omitted when unset');
    t.ok(!result.filePath.includes('request_id='), 'request_id omitted when unset');
    t.ok(!result.filePath.includes('expire_content='), 'expire_content omitted when unset');
    t.ok(!result.filePath.includes('undefined'), 'no undefined values in the say: params');
  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('azureopenai speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.AZUREOPENAI_API_KEY || !process.env.AZUREOPENAI_API_URI) {
    t.pass('skipping azureopenai speech synth tests since AZUREOPENAI_API_KEY/AZUREOPENAI_API_URI is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'azureopenai',
      credentials: {
        api_key: process.env.AZUREOPENAI_API_KEY,
        api_uri: process.env.AZUREOPENAI_API_URI,
        ...(process.env.AZUREOPENAI_TTS_DEPLOYMENT && {model_id: process.env.AZUREOPENAI_TTS_DEPLOYMENT})
      },
      language: 'en-US',
      voice: 'alloy',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed azureopenai audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('assemblyai speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.ASSEMBLYAI_API_KEY) {
    t.pass('skipping assemblyai speech synth tests since ASSEMBLYAI_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'assemblyai',
      credentials: {
        api_key: process.env.ASSEMBLYAI_API_KEY
      },
      language: 'english',
      voice: 'aai-kyla',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed assemblyai audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('mistral speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.MISTRAL_API_KEY) {
    t.pass('skipping mistral speech synth tests since MISTRAL_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambonz! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'mistral',
      credentials: {
        api_key: process.env.MISTRAL_API_KEY
      },
      language: 'en-US',
      voice: process.env.MISTRAL_VOICE_ID || 'voice_478',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed mistral audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('fishaudio speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.FISHAUDIO_API_KEY) {
    t.pass('skipping fishaudio speech synth tests since FISHAUDIO_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambones! ' + Date.now();
  try {
    /* voice 'default' means "send no reference_id" — fish's own default voice */
    const o = await synthAudio(stats, {
      vendor: 'fishaudio',
      credentials: {
        api_key: process.env.FISHAUDIO_API_KEY,
        model_id: 's2.1-pro'
      },
      voice: 'default',
      text,
      renderForCaching: true
    });
    t.ok(!o.servedFromCache, `successfully synthed fishaudio audio to ${o.filePath}`);

    /* the cache render must be raw 8k pcm (r8): fish's wav header carries a
       placeholder RIFF size, so we never ask for wav */
    const o2 = await synthAudio(stats, {
      vendor: 'fishaudio',
      credentials: {api_key: process.env.FISHAUDIO_API_KEY},
      voice: 'default',
      text: text + ' two',
      renderForCaching: true,
      disableTtsCache: true
    });
    t.ok(!o2.servedFromCache, 'fishaudio synthed a second uncached render');
  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('nineninesix speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.NINENINESIX_API_KEY) {
    t.pass('skipping nineninesix speech synth tests since NINENINESIX_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambones! ' + Date.now();
  try {
    const opts = await synthAudio(stats, {
      vendor: 'nineninesix',
      credentials: {
        api_key: process.env.NINENINESIX_API_KEY,
        model_id: 'gepard-1.0'
      },
      language: 'en',
      voice: '775e4dfd-819c-4325-92ec-250f487ef7e3',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthed nineninesix audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('inworld speech synth', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.INWORLD_API_KEY) {
    t.pass('skipping inworld speech synth tests since INWORLD_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambones!';
  try {
    const opts = await synthAudio(stats, {
      vendor: 'inworld',
      credentials: {
        api_key: process.env.INWORLD_API_KEY,
        model_id: 'inworld-tts-1'
      },
      language: 'en',
      voice: 'Ashley',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthesized inworld audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('inworld streaming say: params', async(t) => {
  /* This test asserts the streaming say: path, so it must run with streaming
     enabled. The Google non-streaming test above sets
     JAMBONES_DISABLE_TTS_STREAMING and, on its no-credentials skip path,
     deletes the env var WITHOUT clearing the require cache — so lib/config can
     still be holding 'true' by the time we get here. Re-require to be
     independent of what ran before us.
   */
  delete process.env.JAMBONES_DISABLE_TTS_STREAMING;
  delete require.cache[require.resolve('../lib/config')];
  delete require.cache[require.resolve('../lib/synth-audio')];
  delete require.cache[require.resolve('..')];

  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.INWORLD_API_KEY) {
    t.pass('skipping inworld streaming say: param tests since INWORLD_API_KEY is not provided');
    client.quit();
    return t.end();
  }

  try {
    let result = await synthAudio(stats, {
      vendor: 'inworld',
      credentials: {api_key: process.env.INWORLD_API_KEY, model_id: 'inworld-tts-1.5-mini'},
      language: 'en',
      voice: 'Ashley',
      text: 'This is a test of inworld streaming.',
      options: {temperature: 0.9, audioConfig: {pitch: 2.5, speakingRate: 1.2}},
      disableTtsCache: true
    });
    t.ok(result.filePath.startsWith('say:'), 'inworld returns streaming say: path');
    t.ok(result.filePath.includes('vendor=inworld'), 'streaming path contains vendor=inworld');
    t.ok(result.filePath.includes('voice=Ashley'), 'streaming path contains voice');
    t.ok(result.filePath.includes('model_id=inworld-tts-1.5-mini'), 'streaming path contains model_id');
    t.ok(result.filePath.includes('temperature=0.9'), 'streaming path contains temperature');
    /* pitch and speakingRate are nested under audioConfig; they used to be read
       from the top level and emitted as "undefined"
     */
    t.ok(result.filePath.includes('speakingRate=1.2'), 'audioConfig.speakingRate reaches the say: params');
    t.ok(result.filePath.includes('pitch=2.5'), 'audioConfig.pitch reaches the say: params');
    t.ok(!result.filePath.includes('undefined'), 'no undefined values in the say: params');

    /* options omitted entirely: no stray keys */
    result = await synthAudio(stats, {
      vendor: 'inworld',
      credentials: {api_key: process.env.INWORLD_API_KEY, model_id: 'inworld-tts-1.5-mini'},
      language: 'en',
      voice: 'Ashley',
      text: 'This is a test of inworld streaming.',
      disableTtsCache: true
    });
    t.ok(!result.filePath.includes('speakingRate='), 'speakingRate omitted when unset');
    t.ok(!result.filePath.includes('pitch='), 'pitch omitted when unset');
    t.ok(!result.filePath.includes('undefined'), 'no undefined values when options are omitted');
  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('resemble speech synth', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.RESEMBLE_API_KEY) {
    t.pass('skipping resemble speech synth tests since RESEMBLE_API_KEY is not provided');
    return t.end();
  }
  const text = '<speak prompt="Speak in an excited, upbeat tone">Hello from Resemble!</speak>';
  try {
    const opts = await synthAudio(stats, {
      vendor: 'resemble',
      credentials: {
        api_key: process.env.RESEMBLE_API_KEY,
      },
      language: 'en',
      voice: '3f5fb9f1',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthesized resemble audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('rimelabs speech synth tests mist', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.RIMELABS_API_KEY) {
    t.pass('skipping rimelabs speech synth tests since RIMELABS_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambones!';
  try {
    const opts = await synthAudio(stats, {
      vendor: 'rimelabs',
      credentials: {
        api_key: process.env.RIMELABS_API_KEY,
        model_id: 'mist',
        options: JSON.stringify({
          speedAlpha: 1.0,
          reduceLatency: false
        })
      },
      language: 'eng',
      voice: 'amber',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthesized rimelabs audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('rimelabs speech synth tests mistv2', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.RIMELABS_API_KEY) {
    t.pass('skipping rimelabs speech synth tests since RIMELABS_API_KEY is not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambones!';
  try {
    const opts = await synthAudio(stats, {
      vendor: 'rimelabs',
      credentials: {
        api_key: process.env.RIMELABS_API_KEY,
        model_id: 'mistv2',
        options: JSON.stringify({
          speedAlpha: 1.0,
          reduceLatency: false
        })
      },
      language: 'spa',
      voice: 'pablo',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthesized rimelabs mistv2 audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('whisper speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.OPENAI_API_KEY) {
    t.pass('skipping OPENAI speech synth tests since OPENAI_API_KEY not provided');
    return t.end();
  }
  const text = 'Hi there and welcome to jambones!';
  try {
    let opts = await synthAudio(stats, {
      vendor: 'whisper',
      credentials: {
        api_key: process.env.OPENAI_API_KEY,
        model_id: 'tts-1'
      },
      language: 'en-US',
      voice: 'alloy',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthesized whisper audio to ${opts.filePath}`);

    opts = await synthAudio(stats, {
      vendor: 'whisper',
      credentials: {
        api_key: process.env.OPENAI_API_KEY,
        model_id: 'gpt-realtime-2.1-mini',
        speed: 2
      },
      language: 'en-US',
      voice: 'marin',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache && opts.filePath.endsWith('.r24'),
      `successfully synthesized whisper realtime audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('Deepgram speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.DEEPGRAM_API_KEY) {
    t.pass('skipping Deepgram speech synth tests since DEEPGRAM_API_KEY');
    return t.end();
  }
  const text = 'Hi there and welcome to jambones!';
  try {
    let opts = await synthAudio(stats, {
      vendor: 'deepgram',
      credentials: {
        api_key: process.env.DEEPGRAM_API_KEY
      },
      model: 'aura-asteria-en',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthesized deepgram audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
})

test('Deepgram Flux speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.DEEPGRAM_API_KEY) {
    t.pass('skipping Deepgram Flux speech synth tests since DEEPGRAM_API_KEY');
    return t.end();
  }
  const text = 'Hi there and welcome to jambones!';
  try {
    const opts = await synthAudio(stats, {
      vendor: 'deepgramflux',
      credentials: {
        api_key: process.env.DEEPGRAM_API_KEY
      },
      model: process.env.DEEPGRAM_FLUX_MODEL || 'flux-alexis-en',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache, `successfully synthesized deepgramflux audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('xai speech synth tests', async(t) => {
  const fn = require('..');
  const {synthAudio, client} = fn(opts, logger);

  if (!process.env.XAI_API_KEY) {
    t.pass('skipping xai speech synth tests - no XAI_API_KEY');
    return t.end();
  }
  const text = 'Hi there and welcome to jambones!';
  try {
    const opts = await synthAudio(stats, {
      vendor: 'xai',
      credentials: {
        api_key: process.env.XAI_API_KEY,
        options: JSON.stringify({
          voice: process.env.XAI_VOICE || 'eve',
          speed: 1.0,
          optimize_streaming_latency: 1,
          text_normalization: true
        })
      },
      language: 'en',
      voice: process.env.XAI_VOICE || 'eve',
      text,
      renderForCaching: true
    });
    t.ok(!opts.servedFromCache && opts.filePath, `successfully synthesized xai audio to ${opts.filePath}`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }
  client.quit();
});

test('TTS Cache tests', async(t) => {
  const fn = require('..');
  const {purgeTtsCache, getTtsSize, client} = fn(opts, logger);

  try {
    // save some random tts keys to cache
    const minRecords = 8;
    for (const i in Array(minRecords).fill(0)) {
      await client.set(makeSynthKey({vendor: i, language: i, voice: i, engine: i, model: i, text: i,
        instructions: i}), i);
    }
    const count = await getTtsSize();
    t.ok(count >= minRecords, 'getTtsSize worked.');

    const {purgedCount} = await purgeTtsCache();
    t.ok(purgedCount >= minRecords, `successfully purged at least ${minRecords} tts records from cache`);

    const cached = (await client.keys('tts:*')).length;
    t.equal(cached, 0, `successfully purged all tts records from cache`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }

  try {
    // save some random tts keys to cache
    for (const i in Array(10).fill(0)) {
      await client.set(makeSynthKey({vendor: i, language: i, voice: i, engine: i, text: i, instructions: i}), i);
    }
    // save a specific key to tts cache
    const opts = {vendor: 'aws', language: 'en-US', voice: 'MALE', engine: 'Engine', text: 'Hello World!'};
    await client.set(makeSynthKey(opts), opts.text);

    const {purgedCount} = await purgeTtsCache({all: false, ...opts});
    t.ok(purgedCount === 1, `successfully purged one specific tts record from cache`);

    // returns error for unknown key
    const {purgedCount: purgedCountWhenErrored, error} = await purgeTtsCache({
      all: false,
      vendor: 'non-existing',
      language: 'non-existing',
      voice: 'non-existing',
    });
    t.ok(purgedCountWhenErrored === 0, 'purged no records when specified key was not found');
    t.ok(error, 'error returned when specified key was not found');

    // make sure other tts keys are still there
    const cached = await client.keys('tts:*');
    t.ok(cached.length >= 1, 'successfully kept all non-specified tts records in cache');

    process.env.VG_TRIM_TTS_SILENCE = 'true';
    await client.set(makeSynthKey({ vendor: 'azure' }), 'value');
  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }

  try {
    // clear cache
    await purgeTtsCache();
    // save some random tts keys to cache
    const minRecords = 8;
    const account_sid = "12412512_cabc_5aff"
    const account_sid2 = "22412512_cabc_5aff"
    for (const i in Array(minRecords).fill(0)) {
      await client.set(makeSynthKey({account_sid, vendor: i, language: i, voice: i, engine: i, text: i, instructions: i}), i);
    }
    for (const i in Array(minRecords).fill(0)) {
      await client.set(makeSynthKey({account_sid: account_sid2, vendor: i, language: i, voice: i, engine: i, text: i, instructions: i}), i);
    }
    const {purgedCount} = await purgeTtsCache({account_sid});
    t.equal(purgedCount, minRecords, `successfully purged at least ${minRecords} tts records from cache for account_sid:${account_sid}`);

    let cached = (await client.keys('tts:*')).length;
    t.equal(cached, minRecords, `successfully purged all tts records from cache for account_sid:${account_sid}`);

    const {purgedCount: purgedCount2} = await purgeTtsCache({account_sid: account_sid2});
    t.equal(purgedCount2, minRecords, `successfully purged at least ${minRecords} tts records from cache for account_sid:${account_sid2}`);

    cached = (await client.keys('tts:*')).length;
    t.equal(cached, 0, `successfully purged all tts records from cache`);

  } catch (err) {
    console.error(JSON.stringify(err));
    t.end(err);
  }

  client.quit();
});
