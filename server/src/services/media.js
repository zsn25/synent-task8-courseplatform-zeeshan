// LearnLoop — signed direct uploads to Cloudinary (the file goes browser → Cloudinary, never through our server).
import { v2 as cloudinary } from 'cloudinary';

const FOLDERS = { video: 'learnloop/videos', image: 'learnloop/thumbnails' };

function makeSigner({ cloudName, apiKey, apiSecret }) {
  return {
    /** @param {{ resourceType: 'video'|'image' }} opts */
    signUpload({ resourceType }) {
      const folder = FOLDERS[resourceType];
      const timestamp = Math.floor(Date.now() / 1000);
      const signature = cloudinary.utils.api_sign_request({ folder, timestamp }, apiSecret);
      return { signature, timestamp, folder, apiKey, cloudName, resourceType };
    },
  };
}

export function createMedia(config) {
  return makeSigner({
    cloudName: config.CLOUDINARY_CLOUD_NAME,
    apiKey: config.CLOUDINARY_API_KEY,
    apiSecret: config.CLOUDINARY_API_SECRET,
  });
}

export function fakeMedia() {
  return makeSigner({ cloudName: 'demo', apiKey: 'key', apiSecret: 'secret' });
}
