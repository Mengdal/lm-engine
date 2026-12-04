"use client";

import * as React from "react";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

import { toast } from 'sonner';

import { useT } from '@/lib/i18n';
export interface FlowCommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * FS-0127: availability flags mirror the underlying actions. A command is
   * disabled whenever its action is currently unavailable (e.g. Deploy while
   * the draft has unsaved edits or client errors, panel commands before the
   * canvas has loaded).
   */
  canAddNode: boolean;
  onAddNode: () => void;
  canDeploy: boolean;
  onDeploy: () => void;
  panelsAvailable: boolean;
  onShowValidation: () => void;
  onShowDefinition: () => void;
  onShowTestOutput: () => void;
  historyOpen: boolean;
  onToggleHistory: () => void;
  canFitView: boolean;
  onFitView: () => void;
  className?: string;
}

/**
 * FS-0127: command palette for existing Flow Studio actions only.
 *
 * Commands delegate to the same handlers as the visible UI (palette picker,
 * Deploy dialog, bottom-panel tabs, history toggle, canvas fit-view
 * control), so no action is invented here. Node search/add reuses the
 * existing QuickNodePicker catalog via `onAddNode`; this palette lists
 * command rows only and takes no node definitions, so there is no duplicate
 * node catalog source.
 *
 * Opened with Cmd/Ctrl+K (wired by the caller); Escape closes via the
 * underlying dialog.
 */
export function FlowCommandPalette({
  open,
  onOpenChange,
  canAddNode,
  onAddNode,
  canDeploy,
  onDeploy,
  panelsAvailable,
  onShowValidation,
  onShowDefinition,
  onShowTestOutput,
  historyOpen,
  onToggleHistory,
  canFitView,
  onFitView,
}: FlowCommandPaletteProps) {
  const t = useT();
  /**
   * Run a command row. Unavailable rows stay clickable (not cmdk `disabled`)
   * so a click explains why instead of doing nothing.
   */
  const run = React.useCallback(
    (command: () => void, unavailableReason: string | null) => {
      if (unavailableReason) {
        toast.error(unavailableReason);
        return;
      }
      onOpenChange(false);
      command();
    },
    [onOpenChange],
  );

  const addNodeUnavailable = canAddNode
    ? null
    : !panelsAvailable
      ? t('flow.commandCanvasUnavailable')
      : t('flow.commandNoNodesUnavailable');
  const deployUnavailable = canDeploy ? null : t('flow.commandDeployUnavailable');
  const panelsUnavailable = panelsAvailable ? null : t('flow.commandCanvasUnavailable');
  const fitViewUnavailable = canFitView ? null : t('flow.commandCanvasUnavailable');

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        placeholder={t('flow.typeCommand')}
        aria-label={t('flow.flowCommandPalette')}
        data-testid="flow-command-palette-input"
      />
      <CommandList aria-label={t('flow.flowCommands')}>
        <CommandEmpty>{t('flow.noCommandsFound')}</CommandEmpty>
        <CommandGroup heading={t('flow.flow')}>
          <CommandItem
            aria-disabled={addNodeUnavailable !== null}
            title={addNodeUnavailable ?? undefined}
            className={addNodeUnavailable ? 'opacity-50' : undefined}
            onSelect={() => run(onAddNode, addNodeUnavailable)}
            data-testid="flow-command-add-node"
          >
            <span>{t('flow.addNode')}…</span>
          </CommandItem>
          <CommandItem
            aria-disabled={deployUnavailable !== null}
            title={deployUnavailable ?? undefined}
            className={deployUnavailable ? 'opacity-50' : undefined}
            onSelect={() => run(onDeploy, deployUnavailable)}
            data-testid="flow-command-deploy"
          >
            <span>{t('flow.deployFlow')}</span>
          </CommandItem>
        </CommandGroup>
        <CommandGroup heading={t('flow.panels')}>
          <CommandItem
            aria-disabled={panelsUnavailable !== null}
            title={panelsUnavailable ?? undefined}
            className={panelsUnavailable ? 'opacity-50' : undefined}
            onSelect={() => run(onShowValidation, panelsUnavailable)}
            data-testid="flow-command-show-validation"
          >
            <span>{t('flow.showValidationPanel')}</span>
          </CommandItem>
          <CommandItem
            aria-disabled={panelsUnavailable !== null}
            title={panelsUnavailable ?? undefined}
            className={panelsUnavailable ? 'opacity-50' : undefined}
            onSelect={() => run(onShowDefinition, panelsUnavailable)}
            data-testid="flow-command-show-definition"
          >
            <span>{t('flow.showDefinitionPanel')}</span>
          </CommandItem>
          <CommandItem
            aria-disabled={panelsUnavailable !== null}
            title={panelsUnavailable ?? undefined}
            className={panelsUnavailable ? 'opacity-50' : undefined}
            onSelect={() => run(onShowTestOutput, panelsUnavailable)}
            data-testid="flow-command-show-test-output"
          >
            <span>{t('flow.showTestOutputPanel')}</span>
          </CommandItem>
          <CommandItem
            aria-disabled={panelsUnavailable !== null}
            title={panelsUnavailable ?? undefined}
            className={panelsUnavailable ? 'opacity-50' : undefined}
            onSelect={() => run(onToggleHistory, panelsUnavailable)}
            data-testid="flow-command-toggle-history"
          >
            <span>{historyOpen ? t('flow.hideHistory') : t('flow.showHistory')}</span>
          </CommandItem>
        </CommandGroup>
        <CommandGroup heading={t('flow.view')}>
          <CommandItem
            aria-disabled={fitViewUnavailable !== null}
            title={fitViewUnavailable ?? undefined}
            className={fitViewUnavailable ? 'opacity-50' : undefined}
            onSelect={() => run(onFitView, fitViewUnavailable)}
            data-testid="flow-command-fit-view"
          >
            <span>{t('flow.fitView')}</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
