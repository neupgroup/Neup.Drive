import { prisma } from '@neup/core/database/prisma';

// Converts a resource name to the lowercase slug used in public references.
function toResourceSlug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'resource';
}

// Finds an owned bucket only when both its slug and UUID match.
export async function findOwnedWebdiskBucket(bucketSlug: string, accountId: string) {
  const separatorIndex = bucketSlug.lastIndexOf('--');
  if (separatorIndex <= 0) return null;

  const slug = bucketSlug.slice(0, separatorIndex);
  const id = bucketSlug.slice(separatorIndex + 2);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return null;

  const bucket = await prisma.bucket.findFirst({
    where: { id, project: { created_by: accountId } },
    select: { id: true, name: true },
  });
  if (!bucket || toResourceSlug(bucket.name) !== slug) return null;
  return bucket;
}

// Builds the account-relative namespace used for a bucket's WebDisk files.
export function webdiskBucketPath(bucketId: string) {
  return `buckets/${bucketId}`;
}
