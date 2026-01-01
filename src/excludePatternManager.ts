import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import ignore, { Ignore } from 'ignore';

export class ExcludePatternManager implements vscode.Disposable {
  private ignoreInstance: Ignore;
  private patterns: string[] = [];
  private fileWatcher: vscode.FileSystemWatcher | undefined;
  private workspaceRoot: string | undefined;
  
  private readonly _onPatternsChanged = new vscode.EventEmitter<void>();
  public readonly onPatternsChanged = this._onPatternsChanged.event;

  constructor() {
    this.ignoreInstance = ignore();
    this.workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  }

  async loadPatterns(): Promise<void> {
    this.patterns = [];
    this.ignoreInstance = ignore();

    if (!this.workspaceRoot) {
      return;
    }

    const excludePath = path.join(this.workspaceRoot, '.git', 'info', 'exclude');
    
    try {
      const content = await fs.promises.readFile(excludePath, 'utf-8');
      const lines = content.split('\n');
      
      for (const line of lines) {
        const trimmed = line.trim();
        // Skip empty lines and comments
        if (trimmed && !trimmed.startsWith('#')) {
          this.patterns.push(trimmed);
        }
      }
      
      if (this.patterns.length > 0) {
        this.ignoreInstance.add(this.patterns);
      }
    } catch (error) {
      // File doesn't exist or can't be read - gracefully handle
      console.log('No .git/info/exclude file found or unable to read');
    }
  }

  isIgnored(relativePath: string, isDirectory: boolean = false): boolean {
    if (this.patterns.length === 0) {
      return false;
    }
    // Normalize path separators to forward slashes for ignore library
    let normalizedPath = relativePath.split(path.sep).join('/');
    
    // For directories, also check with trailing slash
    if (isDirectory) {
      return this.ignoreInstance.ignores(normalizedPath) || 
             this.ignoreInstance.ignores(normalizedPath + '/');
    }
    
    return this.ignoreInstance.ignores(normalizedPath);
  }

  getPatternCount(): number {
    return this.patterns.length;
  }

  getPatterns(): string[] {
    return [...this.patterns];
  }

  startWatching(): void {
    if (!this.workspaceRoot) {
      return;
    }

    const excludePattern = new vscode.RelativePattern(
      this.workspaceRoot,
      '.git/info/exclude'
    );

    this.fileWatcher = vscode.workspace.createFileSystemWatcher(excludePattern);
    
    this.fileWatcher.onDidChange(async () => {
      await this.loadPatterns();
      this._onPatternsChanged.fire();
    });

    this.fileWatcher.onDidCreate(async () => {
      await this.loadPatterns();
      this._onPatternsChanged.fire();
    });

    this.fileWatcher.onDidDelete(async () => {
      await this.loadPatterns();
      this._onPatternsChanged.fire();
    });
  }

  dispose(): void {
    this.fileWatcher?.dispose();
    this._onPatternsChanged.dispose();
  }
}
