import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const readJSON = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

try {
  const { repository, versions } = readJSON('../sources.json');
  const reviews = readJSON('../ops/stable-branches.json');
  const refs = execFileSync('git', ['ls-remote', '--heads', repository, 'refs/heads/stable-*'], { encoding: 'utf8' });
  const heads = new Map();
  for (const line of refs.trim().split('\n').filter(Boolean)) {
    const [sha, ref] = line.trim().split(/\s+/);
    heads.set(ref.slice('refs/heads/'.length), sha);
  }

  for (const [version, source] of Object.entries(versions)) {
    const review = reviews[version];
    const releaseLine = /^v(\d+\.\d+)\./.exec(source.tag)?.[1];
    if (!review || !/^stable-\d+\.\d+$/.test(review.branch) ||
        (releaseLine && review.branch !== 'stable-' + releaseLine) ||
        (review.reviewedThrough !== null && !/^[0-9a-f]{40}$/.test(review.reviewedThrough))) {
      throw new Error(`Check the stable branch review record for ${version} (${source.tag})`);
    }
    const { branch, reviewedThrough } = review;
    const tip = heads.get(branch) ?? null;
    if (tip === reviewedThrough) {
      console.log(`${version} ${branch}: ${tip ? 'reviewed through ' + tip : 'no published branch'}`);
      continue;
    }
    process.exitCode = 1;
    if (tip === null) {
      console.log(`${version} ${branch}: branch disappeared. Last reviewed ${reviewedThrough}`);
    } else {
      const start = reviewedThrough ?? source.commit;
      console.log(`${version} ${branch}: ${reviewedThrough ? 'head changed' : 'branch appeared'}. Review ${repository}/compare/${start}...${tip}`);
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
