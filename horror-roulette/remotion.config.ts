import {Config} from '@remotion/cli/config';

// Episode assets live in ./assets and are served with staticFile('...').
Config.setPublicDir('assets');
// Use the system Chromium (no download needed). Override with --browser-executable.
Config.setBrowserExecutable(process.env.REMOTION_BROWSER ?? '/opt/pw-browsers/chromium');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(95);
Config.setCodec('h264');
Config.setCrf(18);
Config.setPixelFormat('yuv420p');
Config.setAudioCodec('aac');
Config.setAudioBitrate('256k');
