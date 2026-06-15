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

function shouldConvertJsonToToon(document: vscode.TextDocument): boolean {
  const direction = getAutoConvertDirection();

  return (
    document.languageId === "json" &&
    isFileDocument(document) &&
    (direction === "both" || direction === "jsonToToon")
  );
}

function shouldConvertToonToJson(document: vscode.TextDocument): boolean {
  const direction = getAutoConvertDirection();

  return (
    document.languageId === "toon" &&
    isFileDocument(document) &&
    (direction === "both" || direction === "toonToJson")
  );
}

function isFileDocument(document: vscode.TextDocument): boolean {
  return document.uri.scheme === "file";
}

async function writeSiblingFile(
  document: vscode.TextDocument,
  extension: ".json" | ".toon",
  content: string
) {
  const targetUri = document.uri.with({
    path: document.uri.path.replace(/\.[^/.]+$/, extension)
  });

  await vscode.workspace.fs.writeFile(targetUri, Buffer.from(content, "utf8"));
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}
