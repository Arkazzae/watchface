# Watch Face Format 4 schemas

The XSD files Google publishes for Watch Face Format version 4, unchanged.
Copyright Samsung Electronics, licensed under Apache-2.0, see `LICENSE.txt`.

They are XSD 1.1, which xmllint cannot read. `pnpm schema` turns them into
`packages/core/src/wff-schema.json`, which the structural check uses. Run it after
replacing these files; a test fails while the table is out of date.
