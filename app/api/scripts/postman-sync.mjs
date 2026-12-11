import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

try {
  process.loadEnvFile();
} catch {
  // .env is optional when env vars are already set
}

function getArg(name) {
  const prefix = `--${name}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
}

const isPull = process.argv.includes('--pull');
const isValidateOnly = process.argv.includes('--validate');
const filePath = resolve(
  process.cwd(),
  getArg('file') || 'postman/kafe.postman_collection.json',
);

if (!existsSync(filePath) && !isPull) {
  console.error(`Collection file not found at: ${filePath}`);
  process.exit(1);
}

let decodedJson = {};
if (existsSync(filePath)) {
  try {
    decodedJson = JSON.parse(readFileSync(filePath, 'utf8'));
  } catch (err) {
    console.error(`Invalid JSON in ${filePath}:`, err.message);
    process.exit(1);
  }
}

if (isValidateOnly) {
  console.log(`Valid Postman collection JSON: ${filePath}`);
  process.exit(0);
}

const apiKey = getArg('key') || process.env.POSTMAN_API_KEY;
if (!apiKey) {
  console.error('Missing Postman API Key.');
  console.error('Get your API key at: https://go.postman.co/settings/me/api-keys');
  console.error('Set POSTMAN_API_KEY in app/api/.env or pass --key=YOUR_API_KEY');
  process.exit(1);
}

const collectionUid =
  getArg('uid') ||
  process.env.POSTMAN_COLLECTION_UID ||
  decodedJson?.info?._postman_id;

if (!collectionUid) {
  console.error('Missing Postman Collection UID.');
  console.error(
    'Set POSTMAN_COLLECTION_UID in app/api/.env or pass --uid=YOUR_COLLECTION_UID',
  );
  process.exit(1);
}

const endpoint = `https://api.getpostman.com/collections/${collectionUid}`;

if (isPull) {
  console.log(`Fetching collection [${collectionUid}] from Postman Cloud...`);
  const res = await fetch(endpoint, {
    headers: {
      'X-Api-Key': apiKey,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    console.error(`Failed to fetch collection (${res.status}): ${await res.text()}`);
    process.exit(1);
  }

  const data = await res.json();
  writeFileSync(filePath, `${JSON.stringify(data.collection, null, 2)}\n`, 'utf8');
  console.log(`Successfully pulled collection into [${filePath}]!`);
  process.exit(0);
}

console.log(
  `Pushing local collection from [${filePath}] to Postman Cloud [${collectionUid}]...`,
);

const res = await fetch(endpoint, {
  method: 'PUT',
  headers: {
    'X-Api-Key': apiKey,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ collection: decodedJson }),
});

if (!res.ok) {
  console.error(
    `Failed to sync collection with Postman Cloud (${res.status}): ${await res.text()}`,
  );
  process.exit(1);
}

const result = await res.json();
console.log(
  `Successfully synced collection '${result.collection?.name}' (ID: ${result.collection?.id}) with Postman Cloud!`,
);
