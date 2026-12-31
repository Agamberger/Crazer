import { readFileSync } from 'fs';
import { join } from 'path';

const ROOT = join(__dirname, '..', '..');
const WRAPPER = 'gradle/wrapper/gradle-wrapper.properties';

const gradleVersion = (path: string): string | undefined =>
  readFileSync(join(ROOT, path), 'utf8').match(/gradle-([\d.]+)-bin\.zip/)?.[1];

describe('Android project', () => {
  it('uses the Gradle version of the installed React Native, else it cannot be built', () => {
    const expected = gradleVersion(`node_modules/@react-native/gradle-plugin/${WRAPPER}`);
    expect(expected).toBeDefined();
    expect(gradleVersion(`android/${WRAPPER}`)).toBe(expected);
  });
});
