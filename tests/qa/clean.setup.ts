import fs from 'node:fs';
import { test as setup } from '@playwright/test';
import { SHOTS_DIR } from './qaShots';

// Runs before the qa-shots project so old shots can't be mistaken for new ones.
setup('wipe qa-shots/', () => {
  fs.rmSync(SHOTS_DIR, { recursive: true, force: true });
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
});
