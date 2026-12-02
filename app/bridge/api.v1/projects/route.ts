import { NextRequest, NextResponse } from 'next/server';
import { getCookie } from '@neup/core/helpers/cookie';
import { prisma } from '@neup/core/database/prisma';
import { logger } from '@neup/logica/logger';
import { resolveAuthenticatedAccountId } from '@/lib/bridge-api';

type ProjectRequestBody = {
  name?: unknown;
};

// Creates a URL-safe slug that includes the UUID used for lookup.
function createProjectSlug(name: string, id: string) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
  return `${slug}--${id}`;
}

// Returns a consistent API error envelope.
function apiError(code: string, description: string, status: number) {
  return NextResponse.json({ status: false, error: { code, description } }, { status });
}

// Logs database failures without returning internal details to API clients.
async function logDatabaseError(error: unknown, method: 'GET' | 'POST') {
  await Promise.resolve().then(() => logger.error({
    error: error instanceof Error
      ? { name: error.name, message: error.message, stack: error.stack }
      : { message: String(error) },
    context: { route: '/bridge/api.v1/projects', method },
  })).catch(() => {});
}

// Detects Prisma's missing-table error so clients receive a useful action.
function isMissingProjectsTable(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2021';
}

// Resolves the caller from a verified authentication token.
async function getAccountId(request: NextRequest) {
  const token = request.headers.get('x-auth') || request.cookies.get('auth')?.value || await getCookie('auth');
  return resolveAuthenticatedAccountId(token);
}

// Creates a project owned by the authenticated account.
export async function POST(request: NextRequest) {
  const accountId = await getAccountId(request);
  if (!accountId) return apiError('not_signed_in', 'Sign in to create a project.', 401);

  let body: ProjectRequestBody;
  try {
    body = await request.json() as ProjectRequestBody;
  } catch {
    return apiError('invalid_json', 'Request body must be valid JSON.', 400);
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) return apiError('invalid_name', 'A project name is required.', 400);
  if (name.length > 120) return apiError('invalid_name', 'Project names must be 120 characters or fewer.', 400);

  try {
    const project = await prisma.$transaction(async (transaction) => {
      await transaction.account.upsert({
        where: { id: accountId },
        update: { accessed_on: new Date() },
        create: { id: accountId, account_type: 'neup', accessed_on: new Date() },
      });

      return transaction.project.create({
        data: { name, created_by: accountId },
        select: { id: true, name: true, created_on: true },
      });
    });
    return NextResponse.json({ status: true, result: { project: { slug: createProjectSlug(project.name, project.id), name: project.name, created_on: project.created_on } } }, { status: 201 });
  } catch (error) {
    await logDatabaseError(error, 'POST');
    if (isMissingProjectsTable(error)) {
      return apiError('migration_required', 'Project tables are not available yet. Apply the pending database migration.', 503);
    }
    return apiError('project_create_failed', 'The project could not be created.', 500);
  }
}

// Lists projects belonging to the authenticated account.
export async function GET(request: NextRequest) {
  const accountId = await getAccountId(request);
  if (!accountId) return apiError('not_signed_in', 'Sign in to view projects.', 401);

  try {
    const projects = await prisma.project.findMany({
      where: { created_by: accountId },
      orderBy: { created_on: 'desc' },
      select: { id: true, name: true, created_on: true },
    });
    return NextResponse.json({
      status: true,
      result: {
        projects: projects.map((project) => ({
          slug: createProjectSlug(project.name, project.id),
          name: project.name,
          created_on: project.created_on,
        })),
      },
    });
  } catch (error) {
    await logDatabaseError(error, 'GET');
    if (isMissingProjectsTable(error)) {
      return apiError('migration_required', 'Project tables are not available yet. Apply the pending database migration.', 503);
    }
    return apiError('projects_list_failed', 'Projects could not be loaded.', 500);
  }
}
