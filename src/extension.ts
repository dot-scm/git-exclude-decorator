import * as vscode from 'vscode';
import { ExcludePatternManager } from './excludePatternManager';
import { ExcludeFileDecorationProvider } from './excludeFileDecorationProvider';

let patternManager: ExcludePatternManager | undefined;
let decorationProvider: ExcludeFileDecorationProvider | undefined;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  console.log('Exclude Decorator: Activating...');
  
  // Initialize pattern manager
  patternManager = new ExcludePatternManager();
  await patternManager.loadPatterns();
  patternManager.startWatching();

  const patterns = patternManager.getPatterns();
  console.log('Exclude Decorator: Loaded patterns:', patterns);

  // Initialize decoration provider
  decorationProvider = new ExcludeFileDecorationProvider(patternManager);

  // Register decoration provider
  const decorationDisposable = vscode.window.registerFileDecorationProvider(decorationProvider);
  context.subscriptions.push(decorationDisposable);

  // Register refresh command
  const refreshCommand = vscode.commands.registerCommand('excludeDecorator.refresh', async () => {
    await patternManager?.loadPatterns();
    decorationProvider?.refresh();
    const count = patternManager?.getPatternCount() ?? 0;
    const loadedPatterns = patternManager?.getPatterns() ?? [];
    console.log('Exclude Decorator: Refreshed patterns:', loadedPatterns);
    vscode.window.showInformationMessage(`Exclude Decorator: Loaded ${count} pattern(s): ${loadedPatterns.join(', ')}`);
  });
  context.subscriptions.push(refreshCommand);

  // Add managers to subscriptions for cleanup
  context.subscriptions.push(patternManager);
  context.subscriptions.push(decorationProvider);

  // Show activation message
  const count = patternManager.getPatternCount();
  console.log(`Exclude Decorator: Activated with ${count} pattern(s)`);
  vscode.window.showInformationMessage(`Exclude Decorator: Activated with ${count} pattern(s)`);
}

export function deactivate(): void {
  patternManager = undefined;
  decorationProvider = undefined;
}
