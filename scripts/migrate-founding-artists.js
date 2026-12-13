import 'dotenv/config';
import { MongoClient } from 'mongodb';
import {
  buildFoundingArtistDocuments,
  runFoundingArtistMigration
} from '../src/server/foundingArtists.js';

const DATABASE_NAME = process.env.MONGODB_DATABASE || 'musician_app';
const dryRun = process.argv.includes('--dry-run');
const publishApproved = process.argv.includes('--publish-approved');

function printPlan(plan, isDryRun, shouldPublish) {
  const rows = plan.map(({ action, document, existingUsername, usernameUpdate, publicationUpdate, reason }) => ({
    action: action === 'insert'
      ? isDryRun ? 'would insert' : 'inserted'
      : action === 'existing' ? 'existing founding artist' : 'rejected',
    username: document.username,
    existingUsername,
    usernameUpdate: usernameUpdate
      ? isDryRun ? `would set to ${usernameUpdate}` : `set to ${usernameUpdate}`
      : undefined,
    publication: (shouldPublish || (
      document.profileData?.portfolioCreationConsent === true &&
      document.profileData?.portfolioVisibility === 'public'
    )) && (action === 'insert' || publicationUpdate)
      ? isDryRun ? 'would publish' : 'published'
      : undefined,
    name: document.name,
    reason: reason || undefined
  }));
  const profilesToPublish = plan.filter((item) =>
    (shouldPublish || (
      item.document.profileData?.portfolioCreationConsent === true &&
      item.document.profileData?.portfolioVisibility === 'public'
    )) && (item.action === 'insert' || item.publicationUpdate)
  ).length;
  const summary = {
    [isDryRun ? 'wouldInsert' : 'inserted']:
      plan.filter((item) => item.action === 'insert').length,
    existingFoundingArtists: plan.filter((item) => item.action === 'existing').length,
    [isDryRun ? 'usernamesToSet' : 'usernamesUpdated']:
      plan.filter((item) => item.usernameUpdate).length,
    [isDryRun ? 'profilesToPublish' : 'profilesPublished']: profilesToPublish,
    rejected: plan.filter((item) => item.action === 'reject').length
  };

  console.log(JSON.stringify({ records: rows, summary }, null, 2));
}

async function migrate() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is required; set it in the environment or .env file.');
  }

  const documents = buildFoundingArtistDocuments();
  const client = new MongoClient(uri);

  try {
    await client.connect();
    const database = client.db(DATABASE_NAME);
    const hasUsersCollection = await database.listCollections(
      { name: 'users' },
      { nameOnly: true }
    ).hasNext();

    if (!hasUsersCollection) {
      throw new Error(
        `The existing users collection was not found in ${DATABASE_NAME}; refusing to create it.`
      );
    }

    const users = database.collection('users');
    const result = await runFoundingArtistMigration(users, documents, { dryRun, publishApproved });
    printPlan(result.plan, dryRun, publishApproved);

    const rejected = result.plan.filter((item) => item.action === 'reject');
    if (rejected.length > 0) {
      if (!dryRun) {
        throw new Error(`${rejected.length} identity collision(s); no profile records were changed.`);
      }
      console.log('Dry run complete; no database documents were written.');
      return;
    }

    if (dryRun) {
      console.log('Dry run complete; no database documents were written.');
      return;
    }

    console.log(
      `Founding artist migration complete: ${result.inserted} inserted, ` +
      `${result.plan.filter((item) => item.action === 'existing').length} existing, ` +
      `${result.updatedUsernames} usernames assigned, ${result.published} profiles published.`
    );
  } finally {
    await client.close();
  }
}

migrate().catch((error) => {
  console.error('Founding artist migration failed:', error);
  process.exitCode = 1;
});
