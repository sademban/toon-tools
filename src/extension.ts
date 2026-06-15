import * as vscode from "vscode";
import { encode, decode } from "@toon-format/toon";

type AutoConvertDirection = "both" | "jsonToToon" | "toonToJson";

export function activate(context: vscode.ExtensionContext) {
  const convertJsonToToon = vscode.commands.registerCommand(
    "toon-tools.convertJsonToToon",
    async () => {
      const editor = vscode.window.activeTextEditor;

      if (!editor) {
        vscode.window.showWarningMessage("Open a JSON document first.");
        return;
      }

      try {
        const text = editor.document.getText();
        const jsonValue = JSON.parse(text);
        const toonText = encode(jsonValue);

        await openNewDocument(toonText + "\n", "toon");
      } catch (error) {
        vscode.window.showErrorMessage(
          `Could not convert JSON to TOON: ${getErrorMessage(error)}`
        );
      }
    }
  );

  const convertToonToJson = vscode.commands.registerCommand(
    "toon-tools.convertToonToJson",
    async () => {
      const editor = vscode.window.activeTextEditor;

      if (!editor) {
        vscode.window.showWarningMessage("Open a TOON document first.");
        return;
      }

      try {
        const text = editor.document.getText();
        const jsonValue = decode(text);
        const jsonText = JSON.stringify(jsonValue, null, 2);

        await openNewDocument(jsonText + "\n", "json");
      } catch (error) {
        vscode.window.showErrorMessage(
          `Could not convert TOON to JSON: ${getErrorMessage(error)}`
        );
      }
    }
  );

  const formatter = vscode.languages.registerDocumentFormattingEditProvider(
    "toon",
    {
      provideDocumentFormattingEdits(document: vscode.TextDocument) {
        try {
          const jsonValue = decode(document.getText());
          const formattedToon = encode(jsonValue) + "\n";

          return [
            vscode.TextEdit.replace(getFullDocumentRange(document), formattedToon)
          ];
        } catch (error) {
          vscode.window.showErrorMessage(
            `Could not format TOON: ${getErrorMessage(error)}`
          );

          return [];
        }
      }
    }
  );

  const autoConvertOnSave = vscode.workspace.onDidSaveTextDocument(
    async (document) => {
      if (!isAutoConvertEnabled()) {
        return;
      }

      try {
        if (isTooLargeForAutoConvert(document)) {
          vscode.window.showWarningMessage(
            "TOON Tools skipped auto-convert because this document is larger than the configured size limit."
          );
          return;
        }

        if (shouldConvertJsonToToon(document)) {
          await writeSiblingFile(
            document,
            ".toon",
            encode(JSON.parse(document.getText())) + "\n"
          );
          return;
        }

        if (shouldConvertToonToJson(document)) {
          const jsonValue = decode(document.getText());
          await writeSiblingFile(
            document,
            ".json",
            JSON.stringify(jsonValue, null, 2) + "\n"
          );
        }
      } catch (error) {
        vscode.window.showErrorMessage(
          `Could not auto-convert with TOON Tools: ${getErrorMessage(error)}`
        );
      }
    }
  );

  context.subscriptions.push(
    convertJsonToToon,
    convertToonToJson,
    formatter,
    autoConvertOnSave
  );
}

export function deactivate() {}

async function openNewDocument(content: string, language: string) {
  const document = await vscode.workspace.openTextDocument({
    content,
    language
  });

  await vscode.window.showTextDocument(document, {
    preview: false
  });
}

function getFullDocumentRange(document: vscode.TextDocument): vscode.Range {
  const firstLine = new vscode.Position(0, 0);
  const lastLine = document.lineAt(document.lineCount - 1);

  return new vscode.Range(firstLine, lastLine.range.end);
}

function isAutoConvertEnabled(): boolean {
  return vscode.workspace
    .getConfiguration("toonTools")
    .get("autoConvertOnSave", false);
}

function getAutoConvertDirection(): AutoConvertDirection {
  return vscode.workspace
    .getConfiguration("toonTools")
    .get("autoConvertDirection", "both");
}

function shouldOverwriteExistingFiles(): boolean {
  return vscode.workspace
    .getConfiguration("toonTools")
    .get("autoConvertOverwriteExisting", false);
}

function getAutoConvertMaxBytes(): number {
  const sizeKb = vscode.workspace
    .getConfiguration("toonTools")
    .get("autoConvertMaxFileSizeKb", 1024);

  return sizeKb * 1024;
}

function isTooLargeForAutoConvert(document: vscode.TextDocument): boolean {
  return Buffer.byteLength(document.getText(), "utf8") > getAutoConvertMaxBytes();
}

function shouldConvertJsonToToon(document: vscode.TextDocument): boolean {
  const direction = getAutoConvertDirection();

  return (
    document.languageId === "json" &&
    isFileDocument(document) &&
    hasFileExtension(document, ".json") &&
    (direction === "both" || direction === "jsonToToon")
  );
}

function shouldConvertToonToJson(document: vscode.TextDocument): boolean {
  const direction = getAutoConvertDirection();

  return (
    document.languageId === "toon" &&
    isFileDocument(document) &&
    hasFileExtension(document, ".toon") &&
    (direction === "both" || direction === "toonToJson")
  );
}

function isFileDocument(document: vscode.TextDocument): boolean {
  return document.uri.scheme === "file";
}

function hasFileExtension(
  document: vscode.TextDocument,
  extension: ".json" | ".toon"
): boolean {
  return document.uri.path.toLowerCase().endsWith(extension);
}

async function writeSiblingFile(
  document: vscode.TextDocument,
  extension: ".json" | ".toon",
  content: string
) {
  const targetUri = getSiblingUri(document, extension);

  if (!targetUri) {
    vscode.window.showWarningMessage(
      "TOON Tools skipped auto-convert because the saved file does not have a .json or .toon extension."
    );
    return;
  }

  if (!(await canWriteTarget(targetUri))) {
    return;
  }

  await vscode.workspace.fs.writeFile(targetUri, Buffer.from(content, "utf8"));
}

function getSiblingUri(
  document: vscode.TextDocument,
  extension: ".json" | ".toon"
): vscode.Uri | undefined {
  const sourceExtension = extension === ".toon" ? ".json" : ".toon";
  const documentPath = document.uri.path;

  if (!documentPath.toLowerCase().endsWith(sourceExtension)) {
    return undefined;
  }

  const targetUri = document.uri.with({
    path: documentPath.slice(0, -sourceExtension.length) + extension
  });

  return targetUri;
}

async function canWriteTarget(targetUri: vscode.Uri): Promise<boolean> {
  if (shouldOverwriteExistingFiles()) {
    return true;
  }

  if (!(await fileExists(targetUri))) {
    return true;
  }

  const choice = await vscode.window.showWarningMessage(
    `TOON Tools auto-convert target already exists: ${targetUri.fsPath}`,
    "Overwrite once",
    "Always overwrite",
    "Cancel"
  );

  if (choice === "Always overwrite") {
    await vscode.workspace
      .getConfiguration("toonTools")
      .update("autoConvertOverwriteExisting", true, vscode.ConfigurationTarget.Global);
    return true;
  }

  if (choice === "Overwrite once") {
    return true;
  }

  return false;
}

async function fileExists(uri: vscode.Uri): Promise<boolean> {
  try {
    await vscode.workspace.fs.stat(uri);
    return true;
  } catch {
    return false;
  }
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}
