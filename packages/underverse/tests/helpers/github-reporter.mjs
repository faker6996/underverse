// node:test reporter: turns each failed test into a GitHub Actions error annotation, so the
// failing test and its message show on the run page. Prints nothing outside GitHub Actions.
import path from "node:path";

const root = process.env.GITHUB_WORKSPACE ?? process.cwd();
const escapeData = (text) => text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
const escapeProperty = (text) => escapeData(text).replaceAll(":", "%3A").replaceAll(",", "%2C");

export default async function* githubReporter(source) {
  for await (const { type, data } of source) {
    if (type !== "test:fail" || !process.env.GITHUB_ACTIONS || data.todo !== undefined) continue;
    const error = data.details?.error;
    if (error?.failureType === "subtestsFailed") continue;

    const cause = error?.cause ?? error;
    const message = String(cause?.stack ?? cause?.message ?? cause).slice(0, 3000);
    const file = data.file ? path.relative(root, data.file) : "";
    yield `\n::error file=${escapeProperty(file)},line=${data.line ?? 1},title=${escapeProperty(data.name)}::${escapeData(message)}\n`;
  }
}
