const fs = require('fs');
const path = require('path');

// Ensure child processes also inherit this patch
const scriptPath = path.resolve(__filename).replace(/\\/g, '/');
if (!process.env.NODE_OPTIONS || !process.env.NODE_OPTIONS.includes('retry-mkdir.js')) {
  process.env.NODE_OPTIONS = (process.env.NODE_OPTIONS ? process.env.NODE_OPTIONS + ' ' : '') + `--require "${scriptPath}"`;
}

const origMkdir = fs.promises.mkdir;
fs.promises.mkdir = async function(p, opts) {
  let attempts = 0;
  while (true) {
    try {
      return await origMkdir.call(this, p, opts);
    } catch (err) {
      if (err.code === 'EPERM' && attempts < 15) {
        attempts++;
        await new Promise(r => setTimeout(r, 50 * attempts));
      } else {
        throw err;
      }
    }
  }
};

const origMkdirSync = fs.mkdirSync;
fs.mkdirSync = function(p, opts) {
  let attempts = 0;
  while (true) {
    try {
      return origMkdirSync.call(this, p, opts);
    } catch (err) {
      if (err.code === 'EPERM' && attempts < 15) {
        attempts++;
        const end = Date.now() + 50 * attempts;
        while (Date.now() < end) {}
      } else {
        throw err;
      }
    }
  }
};
