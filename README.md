# Integra JSON ATR for LCP

This repository holds the shape of a record: a [JSON Schema](https://json-schema.org/draft/2020-12) (draft 2020-12), what each
member means, examples, and the rule for versions.

A record is one JSON object that holds the terms of one sale. The format is named Integra JSON ATR for LCP: ATR stands for Agentic
Transaction Record, and LCP for Legal Context Protocol. The JSON record is Integra's approach, offered as a convenience to the
world.

| Path | What it holds |
|---|---|
| [`published/`](published/) | The published files, in the tree in which they are served |
| [`examples/index.json`](examples/index.json) | The list of examples, with a line on what each shows |
| [`SHA256SUMS`](SHA256SUMS) | The SHA-256 of each published file |
| [`check.mjs`](check.mjs) | The check of the schema, the examples and the digests |

The schema is published at:

```
https://schemas.integraledger.com/json-atr/record-1/1.0.0/record.schema.json
```

## A record

This is the smallest record that fits. It is the file [`examples/fits/smallest.json`](examples/fits/smallest.json).

```json
{
  "atr": 1,
  "id": "145166b3-8ac3-49c6-806a-67388b6f7435",
  "issued": "2027-01-15T09:30:00Z",
  "offer": {
    "version": "1.0",
    "terms": {
      "item": "One wooden chair for 25.00 example credits"
    }
  }
}
```

A record has these four members, all required, and no others. No object in a record names a member twice: two names are the
same when, once their escapes are read, they are the same code points. No name of a member and no string in a record holds a
surrogate that is not one of a pair, or a noncharacter: [RFC 7493](https://www.rfc-editor.org/rfc/rfc7493) forbids both, and
the noncharacters are U+FDD0 to U+FDEF and the last two code points of each plane, such as U+FFFF.

No number in a record is a negative zero. None is another number once it is read as an IEEE 754 double-precision number, the
nearest one and of two equally near the even one, and written again as [RFC 8785](https://www.rfc-editor.org/rfc/rfc8785)
writes a number: in the fewest digits that read back as it, of several such those nearest to it, and of two equally near the
one whose last digit is even. So `9007199254740993`, `0.10000000000000001` and `1e-400` are not taken. None is beyond the
largest such number, as `1e400` is. `0.1`, `5.00` and `1e2` are taken.

| Member | What it holds | What fits |
|---|---|---|
| `atr` | The number of the record's form | The number `1` |
| `id` | The record's identifier | A UUID made at random, in its lowercase 8-4-4-4-12 form. The pattern checks the form only |
| `issued` | When the record was written | A [time](#times) |
| `offer` | The seller's part of the record | An object, as below |

### The seller's part

The member `offer` is the seller's part: what the seller says of one sale. It names its own version, because it is the part that
grows. These are its members in version `1.0`.

| Member | What it holds | What fits | Required |
|---|---|---|---|
| `version` | The version of the seller's part that this one follows | A string: `1.` and the minor number, which has no leading zero, as `1.0`; at most 16 characters | Yes |
| `terms` | The terms of the sale themselves, never a link to them | An object with at least one member | Yes |
| `termsSchema` | A reference to the published schema that the terms follow, where they follow one | A [reference](#identifiers-and-references) that has its `sha256`, since a schema is a file | No |
| `sale` | The seller's own identifier for this sale | A string of 1 to 128 characters | Where `signatures` is present |
| `offered` | The seller's own time of making this offer, written into the part before it is signed | A [time](#times) | Where `signatures` is present |
| `accounts` | The accounts the seller is paid at, each the seller's own string | A list of at least one string, each of 1 to 512 characters, no two the same | No |
| `signatures` | Signatures by the seller's accounts | A list of at least one [entry](#an-entry-of-signatures) | No |
| `attestations` | Statements about the parties | A list of at least one [entry](#an-entry-of-attestations) | No |
| `signingInput` | The definition of the text that the signatures of this part are over | An object, as [below](#the-definition-of-the-text-that-is-signed) | Where `signatures` is present |

**The terms are the seller's own.** The schema says nothing of what is inside `terms`. Where the language of the terms is said,
it is said inside them.

**An amount belongs in a string.** A JSON number does not keep trailing zeros: `5.00` written as a number is the number 5, and
`"5.00"` stays as it is.

**A seller's own members belong inside `terms`.** The seller's part, each reference, and each entry of `signatures` and of
`attestations` may hold members that the version does not name, but a later version may come to use such a name. So a misspelled
name of an optional member also fits, as a member that the version does not name.

**The schema takes every minor version.** A later minor version adds optional members and nothing else, and this schema says
nothing of a member that it does not name. So a record of a later minor version fits it.

### The definition of the text that is signed

`signingInput` says, in the record itself, what the signatures of the seller's part are over. A signed part always holds it.

The text that is signed is the `prefix` and then a digest, with nothing between them and nothing after. The digest is taken of
the bytes of the seller's part without the member that `without` names, which is `signatures`. Nothing else is left out: the
terms, the entries of `attestations`, `signingInput` itself and any member that the version does not name are in those bytes.
The record's `atr`, `id` and `issued` stand outside the seller's part, so they are not.

`signingInput` holds these four members and no others. With the digest `sha256`, they define the text whole.

| Member | What it holds | What fits |
|---|---|---|
| `without` | The names of the members of the seller's part that are left out before the rest is written as bytes | The list `["signatures"]` and no other |
| `canonicalizationMethod` | The identifier of the public standard by which the seller's part, without its member `signatures`, is written as bytes | An [identifier](#identifiers-and-references) |
| `digestMethod` | The name of the digest that is taken of those bytes. `sha256` is the SHA-256, written as 64 lowercase hexadecimal digits. The schema does not say how a digest of another name is written | A string of 1 to 64 visible ASCII characters; the schema takes any such name |
| `prefix` | The text that stands before the digest | A string of 1 to 1024 characters, each a visible ASCII character or a space |

### An entry of `signatures`

| Member | What it holds | What fits | Required |
|---|---|---|---|
| `account` | The account that signed | An [account](#accounts) | Yes |
| `method` | The way that account signed, as a reference to its public definition. That definition says how the text is signed, and how the signature and, where there is one, the public key are written | A [reference](#identifiers-and-references) | Yes |
| `signature` | The signature itself | A string of one or more visible ASCII characters | Yes |
| `publicKey` | The public key of the account that signed, only where the way of signing needs it | A string of one or more visible ASCII characters | No |

The schema does not ask that an account that signed be one of `accounts`. An entry of `signatures` is the one place in the
seller's part that no signature covers.

### An entry of `attestations`

An entry holds one statement about one of the parties, and what the record says of it.

| Member | What it holds | What fits | Required |
|---|---|---|---|
| `party` | The party that the statement is about | `"seller"` or `"buyer"` | Yes |
| `account` | The account that the statement is about. It is an account of that party | An [account](#accounts) | Yes |
| `issuer` | The identifier of the one who issued the statement | An [identifier](#identifiers-and-references) | Yes |
| `format` | The format that the statement is in, as a reference to its public definition | A [reference](#identifiers-and-references) | Yes |
| `attestation` | The statement itself, whole | An object with at least one member | Yes |

### Accounts

An account is written as [CAIP-10](https://standards.chainagnostic.org/CAIPs/caip-10) writes one: in three parts, joined by
colons, as `example:1:account-1`.

| Part | Characters | How many |
|---|---|---|
| The namespace | `a` to `z`, `0` to `9` and `-` | 3 to 8 |
| The reference | `a` to `z`, `A` to `Z`, `0` to `9`, `-` and `_` | 1 to 32 |
| The address | `a` to `z`, `A` to `Z`, `0` to `9`, `-`, `.` and `%` | 1 to 128 |

### Identifiers and references

An identifier is a string with its scheme: a URI, such as an address that begins `https:`, a DID or a URN, or an account as
CAIP-10 writes it. It has at most 2048 characters. Its scheme is made of letters, digits, `+`, `-` and `.`; a colon stands after
it, and at least one character after the colon. After the colon it holds only characters that
[RFC 3986](https://www.rfc-editor.org/rfc/rfc3986) allows in a URI: letters, digits and
`` - . _ ~ : / ? # [ ] @ ! $ & ' ( ) * + , ; = % ``. The pattern takes more than a URI or an account, and these words govern.
Where a member takes an identifier, a string that begins `did:` or `urn:` is a DID or a URN, never an account.

A reference names something that is published: the schema that the terms follow, the definition of a way of signing, or the
definition of a format of statement. A kind of signature or of statement has no other name in a record than the identifier
that its definer gave it.

| Member | What it holds | What fits | Required |
|---|---|---|---|
| `id` | The identifier that its publisher gave to what is referred to | An identifier | Yes |
| `sha256` | The SHA-256 of the file. Where what is referred to is a file, a reference may give it | A string of 64 lowercase hexadecimal digits | In `termsSchema`; elsewhere no |

A reference may hold other members.

### Times

A time is a string that holds a UTC time to the second, as `YYYY-MM-DDTHH:MM:SSZ`. It is a time that exists in the proleptic
Gregorian calendar: there is no month 13, no 30 February, no hour 24 and no leap second. The year 0000 is a year of the calendar.

### Characters

In every limit, a character is one Unicode code point. The visible ASCII characters are those from `!` to `~`. A space is not one
of them.

## Check a document against the schema

Any validator for JSON Schema draft 2020-12 can do it. Give it the schema file and the document.

A document that fits has the shape of a record. The schema does not show that anything in a record is true. A record says of
each statement whom it is about and who issued it, and names the definition of each kind of signature and of statement. These
are the record's own word: the statement itself bears them out or does not, and which definers to trust is the reader's own
choice.

This is one way, in JavaScript, with the validator [Ajv](https://ajv.js.org). Save the program as `check-record.mjs` in a folder
that holds a copy of the schema as `record.schema.json` and a record as `my-record.json`. In that folder, install Ajv with
`npm install ajv` and run `node check-record.mjs`.

```js
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const validate = new Ajv2020({ allErrors: true }).compile(readJson("record.schema.json"));

if (validate(readJson("my-record.json"))) {
  console.log("The document fits.");
} else {
  for (const { instancePath, keyword, message } of validate.errors) {
    console.log(`${instancePath || "The whole document"}: ${keyword}: ${message}`);
  }
  process.exitCode = 1;
}
```

A validator checks the keywords of the schema and not its descriptions. Where a description says more than the keywords do, the
description governs. For example, a validator does not see these faults:

- A time that does not exist in the calendar. The pattern refuses a month, an hour, a minute or a second that does not exist, a
  day 00 and a day above 31. It takes a day that its month does not have, such as `2027-02-30T09:30:00Z`.
- An `id` that was not made at random. The pattern checks only its form.
- A member named twice in one object. Most programs that read JSON keep one of the two and say nothing, so a validator never sees
  the other.
- A surrogate that is not one of a pair, or a noncharacter, in a name or in a string.
- A link in `terms`, where the terms themselves must be.
- A negative zero, a number that is another number once it is read as a double-precision number and written again, or a number
  beyond the largest one. Most programs that read JSON say nothing of any of them.
- An account in an entry of `attestations` that is not an account of the party that the entry names.
- An identifier that is neither a URI nor an account, such as `x:%zz`. The pattern checks its characters only.

The patterns are regular expressions in the dialect of ECMA-262, as JSON Schema asks. In that dialect, as JSON Schema uses it, `$`
matches only at the end of a string. Some validators are built on an engine in which `$` also matches before a line break. So each
string that has a pattern says a second time, with `not` and a pattern that has no anchor, that it is made of visible ASCII
characters only. A validator of either kind then gives the same answer. One fault in such a string may be reported twice, by
`pattern` and by `not`.

## Examples

The files in [`examples/fits`](examples/fits/) fit the schema. Each file in [`examples/does-not-fit`](examples/does-not-fit/) fails
for one reason only. [`examples/index.json`](examples/index.json) says what each shows, and for each that does not fit, the place of
the fault, the keywords that refuse it and, where a member is missing or is not allowed, its name. Every example is made up and
names nothing real.

With Node.js 26 and pnpm, this checks the schema, the examples and the digests:

```sh
pnpm install
pnpm check
```

## Versions

Three things have a version.

- **The form of the record.** `atr` is its number, and it stands in the address of a schema as `record-1`. Each published schema
  is for form 1, with a seller's part of major version 1.
- **The seller's part.** `offer.version` is its version. A later minor version adds optional members and nothing else. It never
  removes, narrows or renames a member, never adds a required member, never adds a member to `signingInput`, and never changes
  what a member means. Anything else is a new major version.
- **Each published file.** Its version stands in its address, as three numbers. The first two are the version of the seller's
  part that the file describes, and the third counts the corrections of the file. **The bytes under a version never change.** A
  correction is a new version of the file.

[`SHA256SUMS`](SHA256SUMS) lists the SHA-256 of each published file. A copy is known by that digest wherever it came from.

## Where the files are published

The folder [`published/`](published/) is the tree that is served under `https://schemas.integraledger.com/`. The address of a file is
that host and the file's path in the folder. The address of a schema is also its `$id`. The files are served from this
repository, by GitHub Pages, as they stand on the branch `main`, once the check has held on them.

## Licence

[Apache License, version 2.0](LICENSE).
