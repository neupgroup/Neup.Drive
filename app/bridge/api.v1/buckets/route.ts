import { NextRequest, NextResponse } from 'next/server';
import { getCookie } from '@neup/core/helpers/cookie';
import { prisma } from '@neup/core/database/prisma';
import { resolveAuthenticatedAccountId } from '@/lib/bridge-api';

type BucketRequestBody = {
  name?: unknown;
  project?: unknown;
  project_slug?: unknown;
  storage?: unknown;
};

const DEFAULT_BUCKET_STORAGE_KB = BigInt(5 * 1024 * 1024);

// Returns a consistent API error envelope.
function apiError(code: string, description: string, status: number) {
  return NextResponse.json({ status: false, error: { code, description } }, { status });
}

// Resolves the caller from a verified authentication token.
async function getAccountId(request: NextRequest) {
  const token = request.headers.get('x-auth') || request.cookies.get('auth')?.value || await getCookie('auth');
  return resolveAuthenticatedAccountId(token);
}

// Builds a URL-safe resource slug that includes the UUID used for lookup.
function createResourceSlug(name: string, id: string) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'resource';
  return `${slug}--${id}`;
}

// Extracts a UUID from a resource slug while enforcing the slug--uuid format.
function parseProjectSlug(projectSlug: string) {
  const separatorIndex = projectSlug.lastIndexOf('--');
  if (separatorIndex <= 0) return null;
  const name = projectSlug.slice(0, separatorIndex);
  const id = projectSlug.slice(separatorIndex + 2);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return null;
  return { name, id };
}

// Resolves a project filter supplied as either a UUID or a project slug.
function parseProjectFilter(value: string) {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (uuid.test(value)) return { id: value };
  return parseProjectSlug(value);
}

// Creates a bucket only inside a project owned by the authenticated account.
export async function POST(request: NextRequest) {
  const accountId = await getAccountId(request);
  if (!accountId) return apiError('not_signed_in', 'Sign in to create a bucket.', 401);

  let body: BucketRequestBody;
  try {
    body = await request.json() as BucketRequestBody;
  } catch {
    return apiError('invalid_json', 'Request body must be valid JSON.', 400);
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const projectSlug = typeof body.project_slug === 'string' ? body.project_slug : typeof body.project === 'string' ? body.project : '';
  if (!name) return apiError('invalid_name', 'A bucket name is required.', 400);
  if (name.length > 120) return apiError('invalid_name', 'Bucket names must be 120 characters or fewer.', 400);
  if (!projectSlug) return apiError('invalid_project', 'A project slug is required.', 400);

  const parsedProject = parseProjectSlug(projectSlug);
  if (!parsedProject) return apiError('invalid_project', 'The project slug is invalid.', 400);

  try {
    const project = await prisma.project.findFirst({ where: { id: parsedProject.id, created_by: accountId }, select: { id: true } });
    if (!project) return apiError('project_not_found', 'The project was not found.', 404);

    let storage = DEFAULT_BUCKET_STORAGE_KB;
    if (body.storage !== undefined) {
      if ((typeof body.storage !== 'number' && typeof body.storage !== 'string') || !/^\d+$/.test(String(body.storage))) {
        return apiError('invalid_storage', 'Storage must be a positive whole number of KB.', 400);
      }
      try {
        storage = BigInt(body.storage);
      } catch {
        return apiError('invalid_storage', 'Storage must be a positive whole number of KB.', 400);
      }
      if (storage <= BigInt(0)) return apiError('invalid_storage', 'Storage must be a positive whole number of KB.', 400);
    }

    const bucket = await prisma.bucket.create({
      data: { name, project_id: project.id, storage },
      select: { id: true, name: true, created_on: true, storage: true },
    });
    return NextResponse.json({
      status: true,
      result: { bucket: { slug: createResourceSlug(bucket.name, bucket.id), name: bucket.name, project: projectSlug, created_on: bucket.created_on, storage: bucket.storage.toString() } },
    }, { status: 201 });
  } catch {
    return apiError('bucket_create_failed', 'The bucket could not be created.', 500);
  }
}

// Lists buckets in projects owned by the authenticated account.
export async function GET(request: NextRequest) {
  const accountId = await getAccountId(request);
  if (!accountId) return apiError('not_signed_in', 'Sign in to view buckets.', 401);

  const projectSlug = request.nextUrl.searchParams.get('project');
  const parsedProject = projectSlug ? parseProjectFilter(projectSlug) : null;
  if (projectSlug && !parsedProject) return apiError('invalid_project', 'The project slug is invalid.', 400);

  try {
    const buckets = await prisma.bucket.findMany({
      where: {
        project: {
          created_by: accountId,
          ...(parsedProject ? { id: parsedProject.id } : {}),
        },
      },
      orderBy: { created_on: 'desc' },
      select: { id: true, name: true, project: { select: { id: true, name: true } }, created_on: true, storage: true },
    });
    return NextResponse.json({
      status: true,
      result: {
        buckets: buckets.map((bucket) => ({
          slug: createResourceSlug(bucket.name, bucket.id),
          name: bucket.name,
          project: createResourceSlug(bucket.project.name, bucket.project.id),
          project_name: bucket.project.name,
          created_on: bucket.created_on,
          storage: bucket.storage.toString(),
        })),
      },
    });
  } catch {
    return apiError('buckets_list_failed', 'Buckets could not be loaded.', 500);
  }
}
