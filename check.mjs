// This program checks the repository. Run it with `pnpm check`.
//
// 1. Each published file has the SHA-256 that SHA256SUMS lists for it, and SHA256SUMS lists no other file.
// 2. Each published schema has its own address as its `$id`, and is itself a schema of JSON Schema draft 2020-12 that a
//    validator compiles.
// 3. Each string in a published schema that has a `pattern` has the `not` beside it, and each `prefix` has its own `not`.
// 4. Each example that fits is accepted by the schema that the index names.
// 5. Each example that does not fit is refused for one reason, at the place and by the keywords that the index names, and
//    for the member that the index names where a member is missing or is not allowed.
// 6. Each example gets the same answer from a validator in whose regular expressions `^` and `$` match at every line.
//
// The check does not test the rules that the schema states in words only, such as the rule on numbers.
//
// The program ends with exit code 0 when all of this holds, and with exit code 1 when any of it does not.

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";

// The folder `published` holds exactly the tree that is served at this address.
const host = "https://schemas.integraledger.com/";

// A string that has a `pattern` says a second time, without an anchor, that it is made of visible ASCII characters only.
const notBesideAPattern = { type: "string", pattern: "[^!-~]" };

// A `prefix` has no `pattern`, because it may hold spaces. It says once, without an anchor, that it is made of visible ASCII
// characters and spaces only.
const notOfAPrefix = { type: "string", pattern: "[^ -~]" };

const read = (path) => readFileSync(new URL(path, import.meta.url));
const readJson = (path) => JSON.parse(read(path));

// This lists every file under a folder, as sorted paths that begin with the folder's own path and use forward slashes.
const filesUnder = (folder) =>
  readdirSync(new URL(`${folder}/`, import.meta.url), { withFileTypes: true })
    .flatMap((entry) => (entry.isDirectory() ? filesUnder(`${folder}/${entry.name}`) : `${folder}/${entry.name}`))
    .sort();

// This lists every object in a schema that has a `pattern`, with its place in the schema. It does not look inside `not`,
// where the second pattern itself stands.
const withPattern = (node, place = "") =>
  node === null || typeof node !== "object"
    ? []
    : [
        ...("pattern" in node ? [{ place, node }] : []),
        ...Object.entries(node).flatMap(([key, value]) => (key === "not" ? [] : withPattern(value, `${place}/${key}`))),
      ];

// This lists every member named `prefix` under a `properties` in a schema, with its place in the schema.
const prefixes = (node, place = "") =>
  node === null || typeof node !== "object"
    ? []
    : Object.entries(node).flatMap(([key, value]) => [
        ...(key === "properties" && value.prefix ? [{ place: `${place}/properties/prefix`, node: value.prefix }] : []),
        ...prefixes(value, `${place}/${key}`),
      ]);

let failures = 0;
const report = (holds, line) => {
  if (!holds) failures += 1;
  console.log(`${holds ? "ok    " : "FAILED"}  ${line}`);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// A validator compiles a schema only when it is a schema of the draft and has no keyword that the validator does not know.
const compiles = (schema) => {
  try {
    new Ajv2020().compile(schema);
    return true;
  } catch {
    return false;
  }
};
const sameList = (a, b) => same([...a].sort(), [...b].sort());

console.log("Published files");
const published = filesUnder("published");
const sums = `${read("SHA256SUMS")}`.trimEnd().split("\n").map((line) => line.split("  "));
report(sameList(published, sums.map(([, path]) => path)), "SHA256SUMS lists every published file and no other");
for (const [digest, path] of sums) {
  const holds = existsSync(new URL(path, import.meta.url)) && createHash("sha256").update(read(path)).digest("hex") === digest;
  report(holds, `${path} has its listed SHA-256`);
}
const schemas = published.filter((path) => path.endsWith(".schema.json"));
for (const path of schemas) {
  const schema = readJson(path);
  report(schema.$id === path.replace("published/", host), `${path} has its address as its $id`);
  report(
    schema.$schema === "https://json-schema.org/draft/2020-12/schema" && compiles(schema),
    `${path} is a schema of JSON Schema draft 2020-12 that a validator compiles`,
  );
  for (const { place, node } of withPattern(schema)) {
    report(same(node.not, notBesideAPattern), `${path}: ${place} has the \`not\` beside its pattern`);
  }
  for (const { place, node } of prefixes(schema)) {
    report(same(node.not, notOfAPrefix), `${path}: ${place} has the \`not\` of a prefix`);
  }
}

const index = readJson("examples/index.json");
const examples = [...index.fits, ...index.doesNotFit];

// With `allErrors` the validator reports every reason for a refusal, so an example with a second fault is noticed.
const schema = readJson(index.schema.replace(host, "published/"));
const validate = new Ajv2020({ allErrors: true }).compile(schema);

console.log("\nExamples");
report(
  sameList(
    filesUnder("examples").filter((path) => path !== "examples/index.json"),
    examples.map(({ file }) => `examples/${file}`),
  ),
  "the index lists every example and no other",
);
report(
  index.fits.every(({ file }) => file.startsWith("fits/")) && index.doesNotFit.every(({ file }) => file.startsWith("does-not-fit/")),
  "each example stands in the folder of its list",
);

console.log("\nExamples that fit");
for (const { file } of index.fits) {
  const fits = validate(readJson(`examples/${file}`));
  report(fits, fits ? file : `${file}: ${JSON.stringify(validate.errors)}`);
}

console.log("\nExamples that do not fit");
for (const { file, at, keywords, member } of index.doesNotFit) {
  const errors = validate(readJson(`examples/${file}`)) ? [] : validate.errors;
  // The members that the validator reports as missing or as not allowed.
  const members = errors.flatMap(({ params }) => [params.missingProperty, params.additionalProperty]).filter((name) => name !== undefined);
  // The example is refused, every error is at the place that the index names, the keywords that refuse are exactly
  // those it names, and so is the member.
  const asListed =
    errors.length > 0 &&
    errors.every((error) => error.instancePath === at) &&
    sameList(
      errors.map((error) => error.keyword),
      keywords,
    ) &&
    same(members, member === undefined ? [] : [member]);
  const place = at === "" ? "the whole document" : at;
  report(asListed, asListed ? `${file}: ${place}: ${keywords.join(" and ")}` : `${file}: ${JSON.stringify(errors)}`);
}

// In the regular expressions of ECMA-262, `^` and `$` match only at the two ends of a string. This engine also matches them
// at every line break inside the string, as the engines of some other languages do. A validator built on it must give every
// example the same answer, and it does so because of the `not` beside each pattern.
const everyLine = (pattern, flags) => new RegExp(pattern, `${flags}m`);
// Ajv asks an engine for this name, which it would write into code that it generates.
everyLine.code = "everyLine";
const validateEveryLine = new Ajv2020({ code: { regExp: everyLine } }).compile(schema);

console.log("\nExamples, where `^` and `$` match at every line");
for (const { file } of examples) {
  const document = readJson(`examples/${file}`);
  report(validateEveryLine(document) === validate(document), `${file}: the same answer`);
}

console.log(failures === 0 ? `\nEverything holds: ${examples.length} examples.` : `\n${failures} of the lines above FAILED.`);
process.exitCode = failures === 0 ? 0 : 1;
