import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { ExcludePatternManager } from './excludePatternManager';

export class ExcludeFileDecorationProvider implements vscode.FileDecorationProvider {
  private readonly _onDidChangeFileDecorations = new vscode.EventEmitter<vscode.Uri | vscode.Uri[] | undefined>();
  public readonly onDidChangeFileDecorations = this._onDidChangeFileDecorations.event;

  private workspaceRoot: string | undefined;

  constructor(private patternManager: ExcludePatternManager) {
    this.workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    
    // Listen for pattern changes
    patternManager.onPatternsChanged(() => {
      this.refresh();
    });
  }

  provideFileDecoration(uri: vscode.Uri): vscode.FileDecoration | undefined {
    if (!this.workspaceRoot) {
      return undefined;
    }

    // Get relative path from workspace root
    const relativePath = path.relative(this.workspaceRoot, uri.fsPath);
    
    // Skip files outside workspace
    if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
      return undefined;
    }

    // Check if it's a directory
    let isDirectory = false;
    try {
      isDirectory = fs.statSync(uri.fsPath).isDirectory();
    } catch {
      // If we can't stat, assume it's a file
    }

    // Check if the path is ignored
    if (this.patternManager.isIgnored(relativePath, isDirectory)) {
      return {
        badge: 'E',
        tooltip: 'Locally excluded via .git/info/exclude',
        color: new vscode.ThemeColor('gitDecoration.ignoredResourceForeground'),
        propagate: false
      };
    }

    return undefined;
  }

  refresh(): void {
    this._onDidChangeFileDecorations.fire(undefined);
  }

  dispose(): void {
    this._onDidChangeFileDecorations.dispose();
  }
}
