'use client';

import * as React from 'react';
import Link from 'next/link';
import { ChevronRight, Copy, Download, Edit3, Eye, FolderInput, MoreHorizontal, Share2, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { FileOrFolder } from '@/lib/types';
import { Button } from '@neup/components/ui/button';
import { Card, CardContent } from '@/components/neup-drive/card-group';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@neup/components/ui/dialog';
import { Input } from '@neup/components/ui/input';
import { Label } from '@neup/components/ui/label';
import { ToastAction } from '@neup/components/ui/toast';
import { toast } from '@neup/core/hooks/useToast';
import { FileListView } from './file-list-view';

type MoveTarget = 'drive' | 'assets' | 'signed';
type ManagedActionTarget = FileOrFolder;

type ContextMenuState = {
  item: FileOrFolder;
  selectionIds: string[];
  x: number;
  y: number;
};

type BackgroundMenuState = {
  x: number;
  y: number;
};

type RenameDialogState = {
  item: FileOrFolder;
  baseName: string;
  extension: string;
  extensionEditable: boolean;
  confirmExtensionChange: boolean;
} | null;

type BreadcrumbItem = {
  label: string;
  href?: string;
};

type SortOption = {
  value: string;
  label: string;
};

type BusyState = {
  itemId: string;
  action: 'rename' | 'move' | 'delete' | 'custom';
};

type ContextMenuAction = {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
};

type ContextMenuSection = {
  title?: string;
  actions: ContextMenuAction[];
};

function splitEditableName(name: string) {
  const lastDotIndex = name.lastIndexOf('.');
  if (lastDotIndex <= 0 || lastDotIndex === name.length - 1) {
    return {
      baseName: name,
      extension: '',
    };
  }

  return {
    baseName: name.slice(0, lastDotIndex),
    extension: name.slice(lastDotIndex + 1),
  };
}

export function FileManager({
  initialFiles = [],
  title = 'My Drive',
  subtitle,
  showHeader = true,
  emptyMessage = 'No files yet.',
  breadcrumbs = [],
  sortOptions = [],
  selectedSort,
  uploadActionHref,
  uploadActionDescription = 'Upload a file to this location.',
  onOpenItem,
  onRenameItem,
  onMoveItem,
  onDeleteItem,
  onCreateFolder,
  onSortChange,
  getMoveTargets,
  canManageItem,
  onSecondaryAction,
  onSecondaryNavigation,
  disableContextMenu = false,
  getItemContextMenuSections,
  getSelectionContextMenuSections,
}: {
  initialFiles?: FileOrFolder[];
  title?: string;
  subtitle?: string;
  showHeader?: boolean;
  emptyMessage?: string;
  breadcrumbs?: BreadcrumbItem[];
  sortOptions?: SortOption[];
  selectedSort?: string;
  uploadActionHref?: string;
  uploadActionDescription?: string;
  onOpenItem?: (item: ManagedActionTarget) => void;
  onRenameItem?: (item: ManagedActionTarget, newName: string) => Promise<void> | void;
  onMoveItem?: (item: ManagedActionTarget, target: MoveTarget) => Promise<void> | void;
  onDeleteItem?: (item: ManagedActionTarget) => Promise<void> | void;
  onCreateFolder?: (name: string) => Promise<void> | void;
  onSortChange?: (value: string) => void;
  getMoveTargets?: (item: ManagedActionTarget) => MoveTarget[];
  canManageItem?: (item: ManagedActionTarget) => boolean;
  onSecondaryAction?: (item: ManagedActionTarget) => Promise<void> | void;
  onSecondaryNavigation?: (item: ManagedActionTarget) => Promise<void> | void;
  disableContextMenu?: boolean;
  getItemContextMenuSections?: (item: ManagedActionTarget) => ContextMenuSection[];
  getSelectionContextMenuSections?: (items: ManagedActionTarget[]) => ContextMenuSection[];
}) {
  const router = useRouter();
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [menu, setMenu] = React.useState<ContextMenuState | null>(null);
  const [backgroundMenu, setBackgroundMenu] = React.useState<BackgroundMenuState | null>(null);
  const [busyState, setBusyState] = React.useState<BusyState | null>(null);
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [lastSelectedId, setLastSelectedId] = React.useState<string | null>(null);
  const [renameDialog, setRenameDialog] = React.useState<RenameDialogState>(null);
  const [createFolderDialogOpen, setCreateFolderDialogOpen] = React.useState(false);
  const [createFolderName, setCreateFolderName] = React.useState('');
  const files = React.useMemo<FileOrFolder[]>(() => {
    const decoratedFiles: FileOrFolder[] = initialFiles.map((item) => ({
      ...item,
      isPending: busyState?.action === 'delete' && busyState.itemId === item.id,
    }));

    if (!uploadActionHref) return decoratedFiles;

    return [
      {
        id: '__upload_action__',
        name: 'Upload',
        type: 'action' as const,
        size: null,
        storageTier: 'cold' as const,
        lastModified: uploadActionDescription,
        members: [],
        actionHref: uploadActionHref,
      } satisfies FileOrFolder,
      ...decoratedFiles,
    ];
  }, [busyState, initialFiles, uploadActionDescription, uploadActionHref]);
  const selectionSummary = selectedIds.length > 0
    ? `${selectedIds.length} item${selectedIds.length === 1 ? '' : 's'} selected`
    : null;
  const isManageable = React.useCallback((item: ManagedActionTarget) => (
    canManageItem ? canManageItem(item) : true
  ), [canManageItem]);

  React.useEffect(() => {
    setSelectedIds((current) => current.filter((id) => files.some((item) => item.id === id)));
    setLastSelectedId((current) => (current && files.some((item) => item.id === current) ? current : null));
  }, [files]);

  React.useEffect(() => {
    if (!menu && !backgroundMenu) return;

    const close = () => {
      setMenu(null);
      setBackgroundMenu(null);
    };
    window.addEventListener('click', close);
    window.addEventListener('keydown', close);
    window.addEventListener('scroll', close, true);

    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('keydown', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [backgroundMenu, menu]);

  React.useEffect(() => {
    if (selectedIds.length === 0 && !menu && !backgroundMenu) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current) return;
      if (containerRef.current.contains(event.target as Node)) return;

      setSelectedIds([]);
      setLastSelectedId(null);
      setMenu(null);
      setBackgroundMenu(null);
    };

    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [backgroundMenu, menu, selectedIds.length]);

  const openContextMenu = React.useCallback((event: React.MouseEvent, item: FileOrFolder) => {
    if (disableContextMenu) return;
    if (item.type === 'action') return;

    event.preventDefault();
    event.stopPropagation();

    const menuWidth = 224;
    const menuHeight = 360;
    const x = Math.min(event.clientX, window.innerWidth - menuWidth - 8);
    const y = Math.min(event.clientY, window.innerHeight - menuHeight - 8);

    const nextSelectedIds = selectedIds.includes(item.id) ? selectedIds : [item.id];
    setSelectedIds(nextSelectedIds);
    setLastSelectedId(item.id);
    setBackgroundMenu(null);
    setMenu({ item, selectionIds: nextSelectedIds, x: Math.max(8, x), y: Math.max(8, y) });
  }, [disableContextMenu, selectedIds]);

  const openBackgroundContextMenu = React.useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();

    const menuWidth = 240;
    const menuHeight = 260;
    const x = Math.min(event.clientX, window.innerWidth - menuWidth - 8);
    const y = Math.min(event.clientY, window.innerHeight - menuHeight - 8);

    setSelectedIds([]);
    setLastSelectedId(null);
    setMenu(null);
    setBackgroundMenu({ x: Math.max(8, x), y: Math.max(8, y) });
  }, []);

  const runOperation = React.useCallback(async (
    item: FileOrFolder,
    body: Record<string, string>
  ) => {
    setBusyState({
      itemId: item.id,
      action: body.action === 'rename' || body.action === 'move' || body.action === 'delete'
        ? body.action
        : 'custom',
    });
    setMenu(null);
    setBackgroundMenu(null);

    try {
      const response = await fetch('/bridge/api.v1/drive/files/operation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filefolder_id: item.id, ...body }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.success) {
        throw new Error(data?.error || 'File operation failed');
      }

      if (body.action === 'delete') {
        const trashToast = toast({
          name: 'file-manager',
          title: 'File moved to Trash.',
          hideClose: true,
          action: (
            <ToastAction
              aria-label={`Undo deleting ${item.name}`}
              onClick={() => {
                trashToast.dismiss();
                void runOperation(item, { action: 'restore' });
              }}
            >
              Undo
            </ToastAction>
          ),
        });
        window.setTimeout(() => {
          trashToast.dismiss();
        }, 10000);
      } else if (body.action === 'restore') {
        toast({
          name: 'file-manager',
          title: 'File restored.',
        });
      } else {
        toast({
          name: 'file-manager',
          title: 'Updated',
          description: `${item.name} was updated.`,
        });
      }
      router.refresh();
    } catch (error) {
      toast({
        name: 'file-manager',
        variant: 'destructive',
        title: 'Operation failed',
        description: error instanceof Error ? error.message : 'Something went wrong.',
      });
    } finally {
      setBusyState(null);
    }
  }, [router]);

  const runCustomOperation = React.useCallback(async (
    item: FileOrFolder,
    action: () => Promise<void> | void,
    operation: BusyState['action'] = 'custom',
  ) => {
    setBusyState({
      itemId: item.id,
      action: operation,
    });
    setMenu(null);
    setBackgroundMenu(null);

    try {
      await action();
    } finally {
      setBusyState(null);
    }
  }, []);

  const renameItem = React.useCallback((item: FileOrFolder) => {
    const parts = splitEditableName(item.name);
    setMenu(null);
    setRenameDialog({
      item,
      baseName: parts.baseName,
      extension: parts.extension,
      extensionEditable: false,
      confirmExtensionChange: false,
    });
  }, []);

  const submitRename = React.useCallback(() => {
    if (!renameDialog) return;

    const trimmedBaseName = renameDialog.baseName.trim();
    const trimmedExtension = renameDialog.extension.trim().replace(/^\./, '');
    const originalParts = splitEditableName(renameDialog.item.name);
    const newName = trimmedExtension ? `${trimmedBaseName}.${trimmedExtension}` : trimmedBaseName;

    if (!trimmedBaseName) return;
    if (!newName) return;

    if (newName === renameDialog.item.name) {
      setRenameDialog(null);
      return;
    }

    if (trimmedExtension !== originalParts.extension && !renameDialog.confirmExtensionChange) {
      setRenameDialog((current) => current ? { ...current, confirmExtensionChange: true } : current);
      return;
    }

    if (onRenameItem) {
      void runCustomOperation(renameDialog.item, async () => {
        await onRenameItem(renameDialog.item, newName);
      }, 'rename');
    } else {
      void runOperation(renameDialog.item, { action: 'rename', new_name: newName });
    }
    setRenameDialog(null);
  }, [onRenameItem, renameDialog, runCustomOperation, runOperation]);

  const moveItem = React.useCallback((item: FileOrFolder, target: MoveTarget) => {
    if (onMoveItem) {
      void runCustomOperation(item, async () => {
        await onMoveItem(item, target);
      }, 'move');
      return;
    }

    void runOperation(item, { action: 'move', to_folder_type: target });
  }, [onMoveItem, runCustomOperation, runOperation]);

  const deleteItem = React.useCallback((item: FileOrFolder) => {
    if (onDeleteItem) {
      void runCustomOperation(item, async () => {
        await onDeleteItem(item);
      }, 'delete');
      return;
    }

    void runOperation(item, { action: 'delete' });
  }, [onDeleteItem, runCustomOperation, runOperation]);

  const openItem = React.useCallback((item: FileOrFolder) => {
    setMenu(null);
    setBackgroundMenu(null);

    if (item.type === 'action' && item.actionHref) {
      router.push(item.actionHref);
      return;
    }

    if (onOpenItem) {
      onOpenItem(item);
      return;
    }

    router.push(`/viewer/${encodeURIComponent(item.id)}`);
  }, [onOpenItem, router]);

  const selectItem = React.useCallback((item: FileOrFolder, index: number, event: React.MouseEvent) => {
    setMenu(null);
    setBackgroundMenu(null);

    if (item.type === 'action') {
      if (item.actionHref) {
        router.push(item.actionHref);
        return;
      }

      if (onOpenItem) {
        onOpenItem(item);
      }
      return;
    }

    if (event.shiftKey) {
      setSelectedIds((current) => {
        const anchorId = lastSelectedId ?? current[current.length - 1] ?? item.id;
        const anchorIndex = files.findIndex((entry) => entry.id === anchorId);
        if (anchorIndex === -1) return [item.id];

        const start = Math.min(anchorIndex, index);
        const end = Math.max(anchorIndex, index);
        return files.slice(start, end + 1).map((entry) => entry.id);
      });
      setLastSelectedId(item.id);
      return;
    }

    if (event.metaKey || event.ctrlKey) {
      setSelectedIds((current) => (
        current.includes(item.id)
          ? current.filter((id) => id !== item.id)
          : [...current, item.id]
      ));
      setLastSelectedId(item.id);
      return;
    }

    const isSingleSelected = selectedIds.length === 1 && selectedIds[0] === item.id;
    if (isSingleSelected) {
      openItem(item);
      return;
    }

    setSelectedIds([item.id]);
    setLastSelectedId(item.id);
  }, [files, lastSelectedId, onOpenItem, openItem, router, selectedIds]);

  const submitCreateFolder = React.useCallback(async () => {
    if (!onCreateFolder) return;

    const trimmedName = createFolderName.trim();
    if (!trimmedName) return;

    try {
      await onCreateFolder(trimmedName);
      setCreateFolderName('');
      setCreateFolderDialogOpen(false);
    } catch (error) {
      toast({
        name: 'file-manager',
        variant: 'destructive',
        title: 'Folder creation failed',
        description: error instanceof Error ? error.message : 'Something went wrong.',
      });
    }
  }, [createFolderName, onCreateFolder]);

  return (
    <div
      ref={containerRef}
      className="space-y-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          setSelectedIds([]);
          setLastSelectedId(null);
          setMenu(null);
          setBackgroundMenu(null);
        }
      }}
      onContextMenu={(event) => {
        if (event.target === event.currentTarget) event.preventDefault();
      }}
    >
      {showHeader ? (
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold font-headline tracking-tight">{title}</h1>
            {subtitle || selectionSummary ? (
              <p className={`mt-1 text-sm ${selectionSummary ? 'font-medium text-primary' : 'text-muted-foreground'}`}>
                {selectionSummary || subtitle}
              </p>
            ) : null}
            {breadcrumbs.length > 0 ? (
              <nav aria-label={`${title} breadcrumb`} className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                {breadcrumbs.map((item, index) => (
                  <React.Fragment key={`${item.label}-${index}`}>
                    {index > 0 ? <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" /> : null}
                    {item.href ? (
                      <Link
                        href={item.href}
                        className="transition-colors hover:font-semibold hover:text-foreground"
                      >
                        {item.label}
                      </Link>
                    ) : (
                      <span className="font-semibold text-foreground">{item.label}</span>
                    )}
                  </React.Fragment>
                ))}
              </nav>
            ) : null}
          </div>
        </div>
      ) : null}
      <div
        className="min-h-[45vh]"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            setSelectedIds([]);
            setLastSelectedId(null);
            setMenu(null);
            setBackgroundMenu(null);
          }
        }}
        onContextMenu={(event) => {
          if (!disableContextMenu) {
            openBackgroundContextMenu(event);
          }
        }}
      >
        {files.length === 0 ? (
          <Card>
            <CardContent className="flex min-h-48 items-center justify-center p-6 text-sm text-muted-foreground">
              {emptyMessage}
            </CardContent>
          </Card>
        ) : (
          <FileListView
            data={files}
            selectedIds={selectedIds}
            onItemClick={selectItem}
            onItemDoubleClick={(item) => openItem(item)}
            onItemContextMenu={openContextMenu}
            onSecondaryAction={onSecondaryAction}
            onSecondaryNavigation={onSecondaryNavigation}
          />
        )}
      </div>
      {menu ? (
        (() => {
          const manageable = isManageable(menu.item);
          const moveTargets: MoveTarget[] = getMoveTargets ? getMoveTargets(menu.item) : ['drive', 'assets', 'signed'];
          const selectedItems = menu.selectionIds
            .map((id) => files.find((item) => item.id === id))
            .filter((item): item is FileOrFolder => Boolean(item && item.type !== 'action'));
          const selectionSections = selectedItems.length > 1
            ? getSelectionContextMenuSections?.(selectedItems)
            : undefined;
          const hasSelectionSections = Boolean(selectionSections && selectionSections.length > 0);
          const customSections = getItemContextMenuSections?.(menu.item);
          const hasCustomSections = Boolean(customSections && customSections.length > 0);

          return (
        <div
          role="menu"
          aria-label={selectedItems.length > 1 ? `${selectedItems.length} selected items actions` : `${menu.item.name} actions`}
          className="fixed z-50 w-56 rounded-md border bg-popover p-1 text-popover-foreground shadow-lg"
          style={{ left: menu.x, top: menu.y }}
          onClick={(event) => event.stopPropagation()}
          onContextMenu={(event) => event.preventDefault()}
        >
          <div className="truncate px-2 py-1.5 text-xs font-medium text-muted-foreground">
            {selectedItems.length > 1 ? `${selectedItems.length} items selected` : menu.item.name}
          </div>
          {hasSelectionSections ? (
            selectionSections?.map((section, sectionIndex) => (
              <React.Fragment key={`selection-section-${sectionIndex}`}>
                {sectionIndex > 0 ? <div className="-mx-1 my-1 h-px bg-muted" /> : null}
                {section.title ? (
                  <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                    {section.title}
                  </div>
                ) : null}
                {section.actions.map((action) => (
                  <ContextMenuButton
                    key={`selection-${action.label}`}
                    icon={action.icon}
                    label={action.label}
                    onClick={() => {
                      setMenu(null);
                      action.onClick();
                    }}
                    disabled={action.disabled}
                    className={action.className}
                  />
                ))}
              </React.Fragment>
            ))
          ) : hasCustomSections ? (
            customSections?.map((section, sectionIndex) => (
              <React.Fragment key={`${menu.item.id}-section-${sectionIndex}`}>
                {sectionIndex > 0 ? <div className="-mx-1 my-1 h-px bg-muted" /> : null}
                {section.title ? (
                  <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                    {section.title}
                  </div>
                ) : null}
                {section.actions.map((action) => (
                  <ContextMenuButton
                    key={`${menu.item.id}-${action.label}`}
                    icon={action.icon}
                    label={action.label}
                    onClick={() => {
                      setMenu(null);
                      action.onClick();
                    }}
                    disabled={action.disabled}
                    className={action.className}
                  />
                ))}
              </React.Fragment>
            ))
          ) : (
            <>
              <ContextMenuButton icon={Eye} label="Open" onClick={() => openItem(menu.item)} disabled={busyState?.itemId === menu.item.id} />
              <div className="-mx-1 my-1 h-px bg-muted" />
              <ContextMenuButton icon={Edit3} label="Rename" onClick={() => renameItem(menu.item)} disabled={busyState?.itemId === menu.item.id || !manageable} />
              {moveTargets.map((target) => (
                <ContextMenuButton
                  key={target}
                  icon={FolderInput}
                  label={`Move to ${target === 'drive' ? 'Drive' : target === 'assets' ? 'Assets' : 'Signed'}`}
                  onClick={() => moveItem(menu.item, target)}
                  disabled={busyState?.itemId === menu.item.id || !manageable}
                />
              ))}
              <div className="-mx-1 my-1 h-px bg-muted" />
              <ContextMenuButton icon={Share2} label="Share" onClick={() => setMenu(null)} disabled />
              <ContextMenuButton icon={Copy} label="Make a copy" onClick={() => setMenu(null)} disabled />
              <ContextMenuButton icon={Download} label="Download" onClick={() => setMenu(null)} disabled />
              <div className="-mx-1 my-1 h-px bg-muted" />
              <ContextMenuButton
                icon={Trash2}
                label="Delete"
                onClick={() => deleteItem(menu.item)}
                disabled={busyState?.itemId === menu.item.id || !manageable}
                className="text-destructive focus:bg-destructive focus:text-destructive-foreground"
              />
              <ContextMenuButton icon={MoreHorizontal} label="Properties" onClick={() => setMenu(null)} disabled />
            </>
          )}
        </div>
          );
        })()
      ) : null}
      {backgroundMenu ? (
        <div
          role="menu"
          aria-label={`${title} page actions`}
          className="fixed z-50 w-60 rounded-md border bg-popover p-1 text-popover-foreground shadow-lg"
          style={{ left: backgroundMenu.x, top: backgroundMenu.y }}
          onClick={(event) => event.stopPropagation()}
          onContextMenu={(event) => event.preventDefault()}
        >
          <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
            Page actions
          </div>
          {onCreateFolder ? (
            <ContextMenuButton
              icon={FolderInput}
              label="Create new folder"
              onClick={() => {
                setBackgroundMenu(null);
                setCreateFolderDialogOpen(true);
              }}
            />
          ) : null}
          {sortOptions.length > 0 ? (
            <>
              <div className="-mx-1 my-1 h-px bg-muted" />
              <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                Sort by
              </div>
              {sortOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="menuitem"
                  className={`flex w-full items-center rounded-sm px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground ${
                    selectedSort === option.value ? 'font-semibold text-foreground' : ''
                  }`}
                  onClick={() => {
                    onSortChange?.(option.value);
                    setBackgroundMenu(null);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </>
          ) : null}
        </div>
      ) : null}
      <Dialog open={createFolderDialogOpen} onOpenChange={setCreateFolderDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Folder</DialogTitle>
            <DialogDescription>
              Add a new folder to the current location.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="create-folder-name">Folder name</Label>
            <Input
              id="create-folder-name"
              value={createFolderName}
              onChange={(event) => setCreateFolderName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void submitCreateFolder();
                }
              }}
              placeholder="New folder"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button type="outlined" variant="tertiary" onClick={() => setCreateFolderDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void submitCreateFolder()}>
              Create folder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={renameDialog !== null} onOpenChange={(open) => !open && setRenameDialog(null)}>
        <DialogContent className="max-w-md rounded-3xl border-slate-200/80 bg-white/95 p-0 shadow-2xl shadow-slate-900/10 backdrop-blur">
          {renameDialog ? (
            <>
              <DialogHeader className="border-b border-slate-200/70 px-6 py-5">
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <Edit3 className="h-5 w-5" />
                </div>
                <DialogTitle className="text-xl font-bold text-slate-900">
                  Rename item
                </DialogTitle>
                <DialogDescription className="text-sm leading-6">
                  Update the name for:
                </DialogDescription>
                <p className="truncate text-sm font-semibold text-slate-900" title={renameDialog.item.name}>
                  {renameDialog.item.name}
                </p>
              </DialogHeader>

              <div className="space-y-4 px-6 py-5">
                <div className="space-y-2">
                  <Label htmlFor="drive-rename-name">New name</Label>
                  <div className="relative">
                    <Input
                      id="drive-rename-name"
                      value={renameDialog.baseName}
                      onChange={(event) => setRenameDialog((current) => (
                        current ? {
                          ...current,
                          baseName: event.target.value,
                          confirmExtensionChange: false,
                        } : current
                      ))}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') submitRename();
                      }}
                      placeholder="Enter a new name"
                      className="h-12 rounded-2xl border-slate-200 px-4 pr-28"
                      autoFocus
                    />
                    {renameDialog.extension ? (
                      renameDialog.extensionEditable ? (
                        <Input
                          value={renameDialog.extension}
                          onChange={(event) => setRenameDialog((current) => (
                            current ? {
                              ...current,
                              extension: event.target.value.replace(/^\./, ''),
                              confirmExtensionChange: false,
                            } : current
                          ))}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') submitRename();
                          }}
                          className="absolute right-2 top-1.5 h-9 w-24 rounded-xl border-slate-200 px-3 text-right"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setRenameDialog((current) => (
                            current ? { ...current, extensionEditable: true } : current
                          ))}
                          className="absolute right-2 top-1.5 inline-flex h-9 min-w-16 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-600"
                        >
                          .{renameDialog.extension}
                        </button>
                      )
                    ) : null}
                  </div>
                </div>

                {renameDialog.confirmExtensionChange ? (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                    Are you sure you want to change the file type for this file?
                  </div>
                ) : null}

                {renameDialog.extension && !renameDialog.extensionEditable ? (
                  <p className="text-xs text-muted-foreground">
                    Click the extension chip to edit the file type.
                  </p>
                ) : null}
                {renameDialog.extensionEditable ? (
                  <p className="text-xs text-muted-foreground">
                    Editing the extension will change the file type and requires confirmation.
                  </p>
                ) : null}
                {!renameDialog.extension ? (
                  <p className="text-xs text-muted-foreground">
                    This item does not currently have a file extension.
                  </p>
                ) : null}
                <div className="hidden">
                </div>
              </div>

              <DialogFooter className="border-t border-slate-200/70 px-6 py-5">
                <Button type="outlined" variant="tertiary" onClick={() => setRenameDialog(null)} className="rounded-full">
                  Cancel
                </Button>
                <Button onClick={submitRename} className="rounded-full shadow-lg shadow-indigo-500/20">
                  {renameDialog.confirmExtensionChange ? 'Confirm Rename' : 'Save Name'}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ContextMenuButton({
  icon: Icon,
  label,
  onClick,
  disabled,
  className,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground disabled:pointer-events-none disabled:opacity-50 ${className ?? ''}`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  );
}
